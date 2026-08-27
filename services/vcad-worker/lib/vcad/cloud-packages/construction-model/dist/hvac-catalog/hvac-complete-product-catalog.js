import { HVAC_PRODUCT_FAMILIES, } from "./hvac-product-catalog.js";
import { HVAC_CIRCULAR_PRODUCT_FAMILIES, } from "./hvac-circular-product-catalog.js";
import { HVAC_SMOKE_CONTROL_PRODUCT_FAMILIES, } from "./hvac-smoke-control-product-catalog.js";
import { HVAC_AIR_TERMINAL_PRODUCT_FAMILIES, } from "./hvac-air-terminal-product-catalog.js";
import { HVAC_CEILING_GRID_TERMINAL_PRODUCT_FAMILIES, } from "./hvac-ceiling-grid-terminal-product-catalog.js";
import { HVAC_AIR_TERMINAL_ACCESSORY_PRODUCT_FAMILIES, } from "./hvac-air-terminal-accessory-product-catalog.js";
import { HVAC_AIR_CONTROL_PRODUCT_FAMILIES, } from "./hvac-air-control-product-catalog.js";
import { HVAC_ACTUATOR_PRODUCT_FAMILIES, HVAC_ACTUATOR_PRODUCT_VARIANTS, } from "./hvac-actuator-product-catalog.js";
import { HVAC_SOUND_ATTENUATOR_PRODUCT_FAMILIES, HVAC_SOUND_ATTENUATOR_PRODUCT_VARIANTS, } from "./hvac-sound-attenuator-product-catalog.js";
import { HVAC_INSULATION_PRODUCT_FAMILIES, HVAC_INSULATION_PRODUCT_VARIANTS, } from "./hvac-insulation-product-catalog.js";
import { HVAC_FLEXIBLE_DUCT_PRODUCT_FAMILIES, HVAC_FLEXIBLE_DUCT_PRODUCT_VARIANTS, } from "./hvac-flexible-duct-product-catalog.js";
import { HVAC_MOUNTING_PRODUCT_FAMILIES, HVAC_MOUNTING_PRODUCT_VARIANTS, } from "./hvac-mounting-product-catalog.js";
import { HVAC_AIR_HANDLING_UNIT_PRODUCT_FAMILIES, HVAC_AIR_HANDLING_UNIT_PRODUCT_VARIANTS, } from "./hvac-air-handling-unit-product-catalog.js";
import { HVAC_CHILLER_PRODUCT_FAMILIES, HVAC_CHILLER_PRODUCT_VARIANTS, } from "./hvac-chiller-product-catalog.js";
import { HVAC_VRV_VRF_PRODUCT_FAMILIES, HVAC_VRV_VRF_PRODUCT_VARIANTS, } from "./hvac-vrv-vrf-product-catalog.js";
import { HVAC_HEATING_COOLING_COIL_PRODUCT_FAMILIES, HVAC_HEATING_COOLING_COIL_PRODUCT_VARIANTS, } from "./hvac-heating-cooling-coil-product-catalog.js";
import { HVAC_FAN_PRODUCT_FAMILIES, HVAC_FAN_PRODUCT_VARIANTS, } from "./hvac-fan-product-catalog.js";
import { HVAC_PIPE_PRODUCT_FAMILIES, } from "./hvac-pipe-product-catalog.js";
import { HVAC_GENERAL_EQUIPMENT_PRODUCT_FAMILIES, } from "./hvac-general-equipment-product-catalog.js";
const uniqueById = (values) => {
    const result = new Map();
    for (const value of values) {
        result.set(value.id, value);
    }
    return [...result.values()];
};
export const HVAC_COMPLETE_PRODUCT_FAMILIES = uniqueById([
    ...HVAC_PRODUCT_FAMILIES,
    ...HVAC_CIRCULAR_PRODUCT_FAMILIES,
    ...HVAC_SMOKE_CONTROL_PRODUCT_FAMILIES,
    ...HVAC_AIR_TERMINAL_PRODUCT_FAMILIES,
    ...HVAC_CEILING_GRID_TERMINAL_PRODUCT_FAMILIES,
    ...HVAC_AIR_TERMINAL_ACCESSORY_PRODUCT_FAMILIES,
    ...HVAC_AIR_CONTROL_PRODUCT_FAMILIES,
    ...HVAC_ACTUATOR_PRODUCT_FAMILIES,
    ...HVAC_SOUND_ATTENUATOR_PRODUCT_FAMILIES,
    ...HVAC_INSULATION_PRODUCT_FAMILIES,
    ...HVAC_FLEXIBLE_DUCT_PRODUCT_FAMILIES,
    ...HVAC_MOUNTING_PRODUCT_FAMILIES,
    ...HVAC_AIR_HANDLING_UNIT_PRODUCT_FAMILIES,
    ...HVAC_CHILLER_PRODUCT_FAMILIES,
    ...HVAC_VRV_VRF_PRODUCT_FAMILIES,
    ...HVAC_HEATING_COOLING_COIL_PRODUCT_FAMILIES,
    ...HVAC_FAN_PRODUCT_FAMILIES,
    ...HVAC_PIPE_PRODUCT_FAMILIES,
    ...HVAC_GENERAL_EQUIPMENT_PRODUCT_FAMILIES,
]);
export const HVAC_COMPLETE_PRODUCT_VARIANTS = uniqueById([
    ...HVAC_ACTUATOR_PRODUCT_VARIANTS,
    ...HVAC_SOUND_ATTENUATOR_PRODUCT_VARIANTS,
    ...HVAC_INSULATION_PRODUCT_VARIANTS,
    ...HVAC_FLEXIBLE_DUCT_PRODUCT_VARIANTS,
    ...HVAC_MOUNTING_PRODUCT_VARIANTS,
    ...HVAC_AIR_HANDLING_UNIT_PRODUCT_VARIANTS,
    ...HVAC_CHILLER_PRODUCT_VARIANTS,
    ...HVAC_VRV_VRF_PRODUCT_VARIANTS,
    ...HVAC_HEATING_COOLING_COIL_PRODUCT_VARIANTS,
    ...HVAC_FAN_PRODUCT_VARIANTS,
]);
export const HVAC_COMPLETE_PRODUCT_FAMILY_BY_ID = new Map(HVAC_COMPLETE_PRODUCT_FAMILIES.map((family) => [
    family.id,
    family,
]));
export const HVAC_COMPLETE_PRODUCT_FAMILY_BY_CODE = (() => {
    const result = new Map();
    for (const family of HVAC_COMPLETE_PRODUCT_FAMILIES) {
        const key = family.code
            .trim()
            .toUpperCase();
        const current = result.get(key) ?? [];
        current.push(family);
        result.set(key, current);
    }
    return result;
})();
export const searchHvacProductFamilies = (query) => {
    const normalized = query
        .trim()
        .toLocaleLowerCase("ro-RO");
    if (!normalized) {
        return [
            ...HVAC_COMPLETE_PRODUCT_FAMILIES,
        ];
    }
    return HVAC_COMPLETE_PRODUCT_FAMILIES
        .filter((family) => {
        const searchable = [
            family.code,
            family.name,
            family.description,
            family.discipline,
            family.kind,
            family.category,
            ...(family.aliases ?? []),
        ]
            .filter((value) => typeof value ===
            "string")
            .join(" ")
            .toLocaleLowerCase("ro-RO");
        return searchable.includes(normalized);
    })
        .sort((first, second) => first.category.localeCompare(second.category) ||
        first.code.localeCompare(second.code));
};
//# sourceMappingURL=hvac-complete-product-catalog.js.map