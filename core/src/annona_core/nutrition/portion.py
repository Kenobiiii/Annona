# SPDX-License-Identifier: AGPL-3.0-or-later
"""Energy and protein of one portion, from its ingredients' nutrition labels. Pure, no I/O."""

from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal

from ..domain import NutritionSource, Product, Quantity, UnitConversionError

_HUNDRED = Decimal(100)


@dataclass(frozen=True)
class PortionNutrition:
    energy_kcal: Decimal
    protein_g: Decimal
    estimated: bool
    """True when any label is an LLM estimate: show the figure as approximate."""


def portion_nutrition(parts: list[tuple[Quantity, Product]]) -> PortionNutrition | None:
    """Sum kcal and protein of ``(amount, product)`` pairs.

    Returns ``None`` when any ingredient has no nutrition or its amount cannot be converted to the
    label's basis (e.g. units without a unit weight): a partial total would look precise but be
    wrong, so the caller shows nothing instead. Values are rounded to whole kcal and grams.
    """
    kcal = Decimal(0)
    protein = Decimal(0)
    estimated = False
    for quantity, product in parts:
        facts = product.nutrition
        if facts is None:
            return None
        try:
            amount = quantity.to(
                facts.basis,
                density_g_per_ml=product.density_g_per_ml,
                unit_weight_g=product.unit_weight_g,
            ).amount
        except UnitConversionError:
            return None
        estimated = estimated or facts.source == NutritionSource.LLM_ESTIMATE
        kcal += amount * facts.energy_kcal / _HUNDRED
        protein += amount * facts.protein_g / _HUNDRED
    return PortionNutrition(
        energy_kcal=kcal.quantize(Decimal(1)),
        protein_g=protein.quantize(Decimal(1)),
        estimated=estimated,
    )
