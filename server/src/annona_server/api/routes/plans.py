# SPDX-License-Identifier: AGPL-3.0-or-later
"""Weekly plans: generate (background job), read and today's meals."""

from __future__ import annotations

from datetime import date
from decimal import Decimal

from fastapi import APIRouter, Request, status
from pydantic import BaseModel, Field
from sqlmodel import Session

from annona_core.domain import MealPlan, MealSlot, PlanStatus, Quantity
from annona_core.nutrition import portion_nutrition

from ...db.repositories import (
    MealPlanRepository,
    PlannedMealRepository,
    RecipeIngredientRepository,
    RecipeRepository,
    SqlProductRepository,
    UserProfileRepository,
)
from ...planner import existing_plan
from ...planner.jobs import plan_job
from ..deps import HouseholdDep, SessionDep
from ..errors import APIError
from ..schemas import JobAccepted, ScheduleIn, ShoppingOptions
from .shopping import to_schedule

router = APIRouter(tags=["plans"])

_SLOT_ORDER = {
    s: i
    for i, s in enumerate([MealSlot.BREAKFAST, MealSlot.LUNCH, MealSlot.SNACK, MealSlot.DINNER])
}


class PlanIn(ShoppingOptions):
    schedule: ScheduleIn
    regenerate: bool = False


@router.post("/plans", status_code=status.HTTP_202_ACCEPTED, response_model=JobAccepted)
def generate_plan(
    body: PlanIn, request: Request, session: SessionDep, household: HouseholdDep
) -> JobAccepted:
    """Optimise the shop and draft the week with the AI (25-90 s): poll the returned job."""
    if existing_plan(session, household.id, body.schedule.week_start) and not body.regenerate:
        raise APIError(409, "plan_exists", "this week already has a plan; send regenerate=true")
    to_schedule(body.schedule)  # validate now, not inside the job
    params = body.model_dump(mode="json")
    run = plan_job(request.app.state.llm_factory, household.id)
    job_id = request.app.state.runner.submit("plan_week", params, run)
    return JobAccepted(job_id=job_id, status_url=f"/api/v1/jobs/{job_id}")


class Ingredient(BaseModel):
    product_id: int
    name: str
    amount: Decimal
    unit: str


class PortionNutritionOut(BaseModel):
    energy_kcal: Decimal
    protein_g: Decimal
    estimated: bool = Field(description="some label is an AI estimate: show as approximate")


class MealOut(BaseModel):
    day: date
    slot: MealSlot
    title: str
    steps: list[str]
    needs: list[str]
    portions: dict[str, list[Ingredient]]  # member name -> their ingredients
    nutrition: dict[str, PortionNutritionOut | None] = Field(
        default_factory=dict,
        description="member name -> kcal/protein of their portion; null when some ingredient's "
        "nutrition is unknown",
    )
    cooked: bool = Field(default=False, description="marked as cooked (pantry already deducted)")


class PlanOut(BaseModel):
    plan: MealPlan
    meals: list[MealOut]


def _plan_out(
    session: Session, plan: MealPlan, day: date | None = None, profile_id: int | None = None
) -> PlanOut:
    names = {
        p.id: p.name for p in UserProfileRepository(session).list(household_id=plan.household_id)
    }
    products = SqlProductRepository(session)
    recipes = RecipeRepository(session)
    ingredients = RecipeIngredientRepository(session)
    grouped: dict[tuple[date, MealSlot], MealOut] = {}
    for planned in PlannedMealRepository(session).list(plan_id=plan.id):
        if (day and planned.day != day) or (profile_id and planned.profile_id != profile_id):
            continue
        recipe = recipes.get(planned.recipe_id) if planned.recipe_id else None
        if recipe is None:
            continue
        key = (planned.day, planned.slot)
        meal = grouped.setdefault(
            key,
            MealOut(
                day=planned.day,
                slot=planned.slot,
                title=recipe.title,
                steps=recipe.steps,
                needs=[
                    n
                    for n, flag in (
                        ("oven", recipe.needs_oven),
                        ("microwave", recipe.needs_microwave),
                        ("air_fryer", recipe.needs_air_fryer),
                    )
                    if flag
                ],
                portions={},
            ),
        )
        member = names.get(planned.profile_id, "household")
        rows = [
            (ing, products.get(ing.product_id)) for ing in ingredients.list(recipe_id=recipe.id)
        ]
        meal.portions[member] = [
            Ingredient(
                product_id=ing.product_id,
                name=product.name if product else "?",
                amount=(ing.amount * planned.servings).quantize(Decimal("0.1")),
                unit=str(ing.unit),
            )
            for ing, product in rows
        ]
        known = [
            (Quantity(amount=ing.amount * planned.servings, unit=ing.unit), product)
            for ing, product in rows
            if product is not None
        ]
        facts = portion_nutrition(known) if len(known) == len(rows) else None
        meal.nutrition[member] = (
            PortionNutritionOut(
                energy_kcal=facts.energy_kcal, protein_g=facts.protein_g, estimated=facts.estimated
            )
            if facts
            else None
        )
        meal.cooked = meal.cooked or planned.cooked_at is not None
    meals = sorted(grouped.values(), key=lambda m: (m.day, _SLOT_ORDER[m.slot]))
    return PlanOut(plan=plan, meals=meals)


def _plan(session: Session, household_id: int, plan_id: int) -> MealPlan:
    plan = MealPlanRepository(session).get(plan_id)
    if plan is None or plan.household_id != household_id:
        raise APIError(404, "not_found", f"plan {plan_id} not found")
    return plan


@router.get("/plans", response_model=PlanOut | None)
def plan_for_week(week: date, session: SessionDep, household: HouseholdDep) -> PlanOut | None:
    """The active plan of the week starting on ``week`` (a Monday), or null."""
    plan = existing_plan(session, household.id, week)
    return _plan_out(session, plan) if plan else None


@router.get("/plans/{plan_id}", response_model=PlanOut)
def get_plan(plan_id: int, session: SessionDep, household: HouseholdDep) -> PlanOut:
    return _plan_out(session, _plan(session, household.id, plan_id))


@router.get("/today", response_model=list[MealOut])
def today(
    session: SessionDep,
    household: HouseholdDep,
    day: date | None = None,
    profile_id: int | None = None,
) -> list[MealOut]:
    """Meals planned for a day (default today) in the active plan: the base of the home screen."""
    day = day or date.today()
    monday = date.fromordinal(day.toordinal() - day.weekday())
    plan = existing_plan(session, household.id, monday)
    if plan is None or plan.status != PlanStatus.ACTIVE:
        return []
    return _plan_out(session, plan, day=day, profile_id=profile_id).meals
