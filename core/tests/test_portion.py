# SPDX-License-Identifier: AGPL-3.0-or-later
from decimal import Decimal

from annona_core.domain import NutritionFacts, NutritionSource, Product, Quantity, Unit
from annona_core.nutrition import portion_nutrition


def food(
    kcal: str,
    protein: str,
    basis: Unit = Unit.G,
    source: NutritionSource = NutritionSource.MANUAL,
    **extra: Decimal,
) -> Product:
    facts = NutritionFacts(
        basis=basis,
        energy_kcal=Decimal(kcal),
        protein_g=Decimal(protein),
        fat_g=Decimal(0),
        carbohydrates_g=Decimal(0),
        source=source,
    )
    return Product(name="P", nutrition=facts, **extra)


def q(amount: str, unit: Unit) -> Quantity:
    return Quantity(amount=Decimal(amount), unit=unit)


def test_sums_ingredients_per_100_g_and_rounds():
    rice = food("350", "7")
    chicken = food("110", "23.5")
    result = portion_nutrition([(q("80", Unit.G), rice), (q("150", Unit.G), chicken)])
    assert result is not None
    assert result.energy_kcal == Decimal(445)  # 280 + 165
    assert result.protein_g == Decimal(41)  # 5.6 + 35.25 = 40.85
    assert result.estimated is False


def test_flags_llm_estimates():
    guess = food("200", "10", source=NutritionSource.LLM_ESTIMATE)
    result = portion_nutrition([(q("100", Unit.G), food("100", "1")), (q("50", Unit.G), guess)])
    assert result is not None
    assert result.estimated is True


def test_converts_units_with_product_data():
    egg = food("143", "12.6", unit_weight_g=Decimal(60))  # per 100 g, counted in units
    oil = food("900", "0", density_g_per_ml=Decimal("0.92"))  # per 100 g, measured in ml
    result = portion_nutrition([(q("2", Unit.UNIT), egg), (q("10", Unit.ML), oil)])
    assert result is not None
    assert result.energy_kcal == Decimal(254)  # 171.6 + 82.8


def test_unknown_when_any_ingredient_is_unknown():
    rice = food("350", "7")
    assert portion_nutrition([(q("80", Unit.G), rice), (q("1", Unit.G), Product(name="X"))]) is None
    no_weight = food("143", "12.6")
    assert portion_nutrition([(q("2", Unit.UNIT), no_weight)]) is None


def test_empty_portion_is_zero():
    result = portion_nutrition([])
    assert result is not None
    assert result.energy_kcal == 0
