import type React from "react"
import { useEffect, useState, useMemo, useRef } from "react"
import "./Report.css"
import { useNavigate } from "react-router-dom"
import { Droplet, AlertTriangle } from "lucide-react"
import jsPDF from "jspdf"
import html2canvas from "html2canvas"
import { useTranslation } from "react-i18next"

// Auth
import { auth, db } from "../../firebase"
import { useAuthState } from "react-firebase-hooks/auth"

// Firestore
import { collection, getDocs, query, orderBy, limit } from "firebase/firestore"

// Charts – Recharts
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
  AreaChart,
  Area,
} from "recharts"

/* ---------- Types ---------- */

type EligibilityCategory =
  | "rechargePossible"
  | "storageOnly"
  | "notRecommended"

interface EligibilityFormData {
  locationContext: string
  rechargeLegallyAllowed: string
  roofSurface: string
  roofUse: string
  okNonPotableUse: string
  openGroundSpace: string
  storageTankSpace: string
  septicProximity: string
  sewerOnLine: string
  mainGoal: string
  roofMaterial: string // 🔹 added to match combined Calculator

  // Demand & finance
  numPeople?: string
  avgWaterDemand?: string
  primaryWaterSource?: string
  harvestUsePercent?: string
}

interface EligibilityDoc extends EligibilityFormData {
  eligibilityCategory: EligibilityCategory
  timestamp: any
  createdAt?: number
}

interface VarshaBandhanCalculation {
  lat: number
  lon: number
  state: string | null
  district: string | null
  area_m2: number
  annual_rain_mm: number
  harvestable_kl_yr: number
  // Optional – older versions may have this
  roof_runoff_kl_yr?: number
  // Different versions may have either of these:
  peak_runoff_lps?: number
  peak_runoff_m3_per_hr?: number
  slope_percent: number
  hydro_setting: string
  principal_aquifer: string

  // 🔹 new optional fields from combined Calculator
  soil_type?: string
  soil_group?: string
  runoff_coefficient_dynamic?: number
  runoff_coefficient_harvest?: number

  gw_depth_m_bgl: number | null
  gw_depth_source: string
  recommended_structure: string
  recommended_dimensions?: string // 🔹 now stored from Calculator
  feasibility_status: string
  timestamp: any
  createdAt?: number
}

type TFunction = (key: string, options?: any) => string

/* ---------- Simple helpers ---------- */

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))

const formatINR = (value: number | null | undefined) => {
  if (value == null || !isFinite(value)) return "—"
  return `₹${Math.round(value).toLocaleString("en-IN")}`
}

const eligibilityLabel = (cat: EligibilityCategory | undefined) => {
  switch (cat) {
    case "rechargePossible":
      return "Recharge & Storage Possible"
    case "storageOnly":
      return "Storage Only"
    case "notRecommended":
      return "Not Recommended"
    default:
      return "Not Assessed"
  }
}

const feasibilityChipColor = (feas: string | undefined) => {
  if (!feas) return "neutral"
  if (feas.startsWith("Feasible (")) return "good"
  if (feas.startsWith("Feasible with Mitigations")) return "warning"
  if (feas === "Feasible") return "good"
  if (feas === "Feasible with Mitigations") return "warning"
  return "bad"
}

/* ---------- Pretty mappers (short labels) ---------- */

const prettyLocationContext = (value: string) => {
  switch (value) {
    case "denseUrban":
      return "Dense urban, limited open space"
    case "urban":
      return "Urban area, moderate open space"
    case "periRural":
      return "Peri-urban / rural, ample open space"
    case "rural":
      return "Rural area"
    default:
      return value
  }
}

const prettyRechargeLegallyAllowed = (value: string) => {
  switch (value) {
    case "yes":
      return "Recharge permitted"
    case "no":
      return "Recharge not permitted"
    case "notSure":
      return "Permission not known"
    default:
      return value
  }
}

const prettyRoofSurface = (value: string) => {
  switch (value) {
    case "plainPaint":
      return "Standard painted RCC/tiles"
    case "waterproofing":
      return "Cool or waterproofed roof"
    case "bitumenChemical":
      return "Bitumen / chemical-coated roof"
    default:
      return value
  }
}

const prettyRoofUse = (value: string) => {
  switch (value) {
    case "residential":
      return "Residential roof use"
    case "parking":
      return "Parking / vehicle movement"
    case "industrial":
      return "Industrial or heavy-use roof"
    default:
      return value
  }
}

const prettyRoofMaterial = (value: string) => {
  switch (value) {
    case "metal":
      return "Metal / sheet roof"
    case "tiles":
      return "Tiled / sloping roof"
    case "flat":
      return "Flat RCC / slab roof"
    case "thatched":
      return "Thatched / natural roof"
    case "other":
      return "Other material"
    default:
      return value
  }
}

const prettyOkNonPotableUse = (value: string) => {
  switch (value) {
    case "yes":
      return "Non-potable use acceptable"
    case "no":
      return "Drinking-quality expected"
    default:
      return value
  }
}

const prettyOpenGroundSpace = (value: string) => {
  switch (value) {
    case "none":
      return "No open unpaved ground"
    case "verySmall":
      return "Very limited area (<1 × 1 m)"
    case "small":
      return "Space for one ~1 × 1 m pit"
    case "comfortable":
      return "Comfortable garden / setback area"
    default:
      return value
  }
}

const prettyStorageTankSpace = (value: string) => {
  switch (value) {
    case "none":
      return "No tank / sump space"
    case "smallDrums":
      return "Space only for small drums"
    case "oneThousand":
      return "Space for one ~1000 L tank"
    case "twoThousandPlus":
      return "Space for multiple / large tanks"
    default:
      return value
  }
}

const prettySepticProximity = (value: string) => {
  switch (value) {
    case "noSeptic":
      return "No septic / soak pit on plot"
    case "within3":
      return "Within 3 m of proposed structure"
    case "threeToTen":
      return "3–10 m from proposed structure"
    case "greaterTen":
      return ">10 m from proposed structure"
    case "unknown":
      return "Distance not known"
    default:
      return value
  }
}

const prettySewerOnLine = (value: string) => {
  switch (value) {
    case "no":
      return "No sewer / drain on recharge line"
    case "yes":
      return "Sewer / open drain on recharge line"
    case "notSure":
      return "Condition not known"
    default:
      return value
  }
}

const prettyMainGoal = (value: string) => {
  switch (value) {
    case "storageOnly":
      return "Storage only"
    case "rechargeOnly":
      return "Recharge only"
    case "both":
      return "Combined storage and recharge"
    default:
      return value
  }
}

const prettyPrimaryWaterSource = (value: string | undefined) => {
  switch (value) {
    case "piped":
      return "Piped / municipal supply"
    case "borewell":
      return "Borewell / tube well"
    case "tanker":
      return "Tanker-supplied water"
    case "mixed":
      return "Mixed (piped + tanker / borewell)"
    default:
      return value || "—"
  }
}

/* ---------- Overall decisions ---------- */

const overallDecisionText = (
  eligibility: EligibilityDoc | null,
  calc: VarshaBandhanCalculation | null
) => {
  if (!eligibility && !calc) {
    return "Complete the eligibility check and mapping to see a full report."
  }

  const eligCat = eligibility?.eligibilityCategory
  const feas = calc?.feasibility_status

  if (eligCat === "rechargePossible" && feas === "Feasible") {
    return "Your site is suitable for both groundwater recharge and storage-based rainwater harvesting."
  }
  if (eligCat === "rechargePossible" && feas === "Feasible with Mitigations") {
    return "Recharge is generally possible, but the site will need some design mitigations (for example, careful siting, additional filtration, or staged structures)."
  }
  if (eligCat === "storageOnly") {
    if (feas === "Feasible" || feas === "Feasible with Mitigations") {
      return "Recharge is restricted or not advised, but storage-based rainwater harvesting (tanks/sumps) is still feasible."
    }
    return "Based on your answers, only limited storage is advisable and recharge structures should be avoided."
  }
  if (eligCat === "notRecommended") {
    return "Given your constraints (space, safety, or legal restrictions), rainwater harvesting is currently not recommended without major changes."
  }

  if (calc) {
    if (feas === "Feasible") {
      return "Hydrologically, the site looks feasible for rainwater harvesting. Please complete the eligibility questionnaire to confirm practical constraints."
    }
    if (feas === "Feasible with Mitigations") {
      return "Hydrologically, the site may work with mitigations. Complete the eligibility questionnaire to check legal/safety conditions."
    }
    if (feas === "Not Feasible / Redesign") {
      return "Based on rainfall, slope and runoff, the current roof/plot configuration is not ideal. Consider redesigning roof drainage or selecting a different catchment."
    }
  }

  return "More information is required to provide a clear recommendation."
}

/* ---------- Detailed summary (single paragraph) ---------- */

const overallDetailedSummary = (
  eligibility: EligibilityDoc | null,
  calc: VarshaBandhanCalculation | null
): string | null => {
  if (!eligibility && !calc) return null

  const parts: string[] = []

  if (eligibility) {
    const goal = prettyMainGoal(eligibility.mainGoal)
    const context = prettyLocationContext(eligibility.locationContext)
    const rechargePerm = prettyRechargeLegallyAllowed(
      eligibility.rechargeLegallyAllowed
    )
    const openSpace = prettyOpenGroundSpace(eligibility.openGroundSpace)
    const tankSpace = prettyStorageTankSpace(eligibility.storageTankSpace)

    parts.push(
      `You indicated that the site is in a “${context}” setting and your primary objective is “${goal}”.`
    )

    parts.push(
      `Recharge permission is currently recorded as “${rechargePerm}”, with open ground described as “${openSpace}” and storage tank space as “${tankSpace}”.`
    )

    const septic = prettySepticProximity(eligibility.septicProximity)
    const sewer = prettySewerOnLine(eligibility.sewerOnLine)
    parts.push(
      `Sanitation constraints include septic/soak pit distance described as “${septic}” and sewer or drain along the recharge line as “${sewer}”.`
    )
  }

  if (calc) {
    parts.push(
      `Hydrologically, the mapped roof area is ${calc.area_m2.toFixed(
        1
      )} m² with an annual rainfall of about ${calc.annual_rain_mm.toFixed(
        0
      )} mm, giving an estimated harvestable yield of ${calc.harvestable_kl_yr.toFixed(
        1
      )} kL per year.`
    )

    if (calc.peak_runoff_lps != null || calc.peak_runoff_m3_per_hr != null) {
      const peakLps =
        calc.peak_runoff_lps ??
        (calc.peak_runoff_m3_per_hr != null
          ? (calc.peak_runoff_m3_per_hr * 3600) / 1000
          : null)
      if (peakLps != null) {
        parts.push(
          `Peak runoff from the catchment is approximately ${peakLps.toFixed(
            2
          )} L/s, which guides the sizing of conveyance and recharge structures.`
        )
      }
    }

    parts.push(
      `The site lies in a “${calc.hydro_setting}” hydrogeological setting with principal aquifer “${calc.principal_aquifer}”.`
    )

    if (calc.gw_depth_m_bgl != null) {
      parts.push(
        `Groundwater depth is estimated at about ${calc.gw_depth_m_bgl.toFixed(
          1
        )} m below ground level (${calc.gw_depth_source}).`
      )
    }

    parts.push(
      `Given these conditions, the recommended structure type is “${calc.recommended_structure}”.`
    )
  }

  return parts.join(" ")
}

/* ---------- FINANCE ---------- */

const FINANCE_CONSTANTS = {
  rechargePitLow: 15000,
  rechargePitHigh: 40000,
  rechargeTrenchLow: 60000,
  rechargeTrenchHigh: 120000,
  rechargeShaftLow: 80000,
  rechargeShaftHigh: 200000,
  tankCostPerKLLow: 4000,
  tankCostPerKLHigh: 8000,
  pipedWaterPerKLLow: 20,
  pipedWaterPerKLLHigh: 40,
  tankerWaterPerKLLow: 100,
  tankerWaterPerKLLHigh: 200,
}

interface FinanceEstimate {
  capexLow: number
  capexHigh: number
  annualSavingsLow: number
  annualSavingsHigh: number
  paybackBestYears: number | null
  paybackConservativeYears: number | null
  demandCoveragePercent: number | null
  notes: string
}

const computeFinanceEstimate = (
  eligibility: EligibilityDoc | null,
  calc: VarshaBandhanCalculation | null,
  t: TFunction
): FinanceEstimate | null => {
  if (!calc) return null

  const {
    rechargePitLow,
    rechargePitHigh,
    rechargeTrenchLow,
    rechargeTrenchHigh,
    rechargeShaftLow,
    rechargeShaftHigh,
    tankCostPerKLLow,
    tankCostPerKLHigh,
    pipedWaterPerKLLow,
    pipedWaterPerKLLHigh,
    tankerWaterPerKLLow,
    tankerWaterPerKLLHigh,
  } = FINANCE_CONSTANTS

  // --- 1. Demand & usable harvest from eligibility ---
  const numPeople = eligibility?.numPeople ? Number(eligibility.numPeople) : 0
  const perPerson = eligibility?.avgWaterDemand
    ? Number(eligibility.avgWaterDemand)
    : 0
  const harvestUsePct = eligibility?.harvestUsePercent
    ? Number(eligibility.harvestUsePercent)
    : 100

  const harvestUseFraction = clamp01(harvestUsePct / 100)

  const dailyDemandL = numPeople > 0 && perPerson > 0 ? numPeople * perPerson : 0
  const annualDemandKL =
    dailyDemandL > 0 ? (dailyDemandL * 365) / 1000 : null

  const theoreticalHarvestKL = calc.harvestable_kl_yr * harvestUseFraction
  const usableKL =
    annualDemandKL != null
      ? Math.min(theoreticalHarvestKL, annualDemandKL)
      : theoreticalHarvestKL

  const demandCoveragePercent =
    annualDemandKL && annualDemandKL > 0
      ? (usableKL / annualDemandKL) * 100
      : null

  // --- 2. CAPEX based on structures & tank size ---
  let rechargeCapexLow = 0
  let rechargeCapexHigh = 0

  const struct = (calc.recommended_structure || "").toLowerCase()

  if (struct.includes("pit") && !struct.includes("shaft")) {
    rechargeCapexLow = rechargePitLow
    rechargeCapexHigh = rechargePitHigh
  } else if (struct.includes("trench")) {
    rechargeCapexLow = rechargeTrenchLow
    rechargeCapexHigh = rechargeTrenchHigh
  } else if (struct.includes("shaft") || struct.includes("borewell")) {
    rechargeCapexLow = rechargeShaftLow
    rechargeCapexHigh = rechargeShaftHigh
  }

  // tank size ~10% of usable harvest, capped 2–25 kL
  const targetStorageKL = Math.max(2, Math.min(usableKL * 0.1 || 0, 25))

  const storageCapexLow = targetStorageKL * tankCostPerKLLow
  const storageCapexHigh = targetStorageKL * tankCostPerKLHigh

  const eligCat = eligibility?.eligibilityCategory

  let capexLow = storageCapexLow
  let capexHigh = storageCapexHigh

  if (eligCat === "rechargePossible") {
    capexLow += rechargeCapexLow
    capexHigh += rechargeCapexHigh
  }

  // --- 3. Value of each kL depending on source of water ---
  let valuePerKLLow: number
  let valuePerKLHigh: number

  switch (eligibility?.primaryWaterSource) {
    case "piped":
      valuePerKLLow = pipedWaterPerKLLow
      valuePerKLHigh = pipedWaterPerKLLHigh
      break
    case "tanker":
      valuePerKLLow = tankerWaterPerKLLow
      valuePerKLHigh = tankerWaterPerKLLHigh
      break
    case "borewell":
      valuePerKLLow = pipedWaterPerKLLow * 0.25
      valuePerKLHigh = pipedWaterPerKLLHigh * 0.25
      break
    case "mixed":
      valuePerKLLow = (pipedWaterPerKLLow + tankerWaterPerKLLow) / 2
      valuePerKLHigh = (pipedWaterPerKLLHigh + tankerWaterPerKLLHigh) / 2
      break
    default:
      valuePerKLLow = (pipedWaterPerKLLow + tankerWaterPerKLLow) / 2
      valuePerKLHigh = (pipedWaterPerKLLHigh + tankerWaterPerKLLHigh) / 2
  }

  const annualSavingsLow = usableKL * valuePerKLLow
  const annualSavingsHigh = usableKL * valuePerKLHigh

  const paybackBestYears =
    annualSavingsHigh > 0 ? capexLow / annualSavingsHigh : null
  const paybackConservativeYears =
    annualSavingsLow > 0 ? capexHigh / annualSavingsLow : null

  const notes = t("report.finance.notes")

  return {
    capexLow,
    capexHigh,
    annualSavingsLow,
    annualSavingsHigh,
    paybackBestYears,
    paybackConservativeYears,
    demandCoveragePercent,
    notes,
  }
}

/* ---------- Monthly water-balance (for Recharts) ---------- */

const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
const MONTH_KEYS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
]

// simple India-style rainfall distribution (sums to 1)
const MONTH_RAINFALL_FRACTIONS = [
  0.02, // Jan
  0.02, // Feb
  0.03, // Mar
  0.05, // Apr
  0.08, // May
  0.11, // Jun
  0.18, // Jul
  0.2, // Aug
  0.15, // Sep
  0.09, // Oct
  0.05, // Nov
  0.02, // Dec
]

interface MonthlyBalanceRow {
  monthKey: string
  monthLabel: string
  availableKL: number
  demandKL: number
  deficitKL: number
}

interface TankLevelRow {
  monthKey: string
  monthLabel: string
  tankFillPercent: number
}

interface WaterBalanceResult {
  monthly: MonthlyBalanceRow[]
  tank: TankLevelRow[]
  annualDemandKL: number | null
  effectiveUsedKL: number | null
  tankCapacityKL: number | null
  demandCoveragePercent: number | null
}

const computeWaterBalance = (
  eligibility: EligibilityDoc | null,
  calc: VarshaBandhanCalculation | null,
  t: TFunction
): WaterBalanceResult | null => {
  if (!calc) return null

  const numPeople = eligibility?.numPeople ? Number(eligibility.numPeople) : 0
  const perPerson = eligibility?.avgWaterDemand
    ? Number(eligibility.avgWaterDemand)
    : 0
  const harvestUsePct = eligibility?.harvestUsePercent
    ? Number(eligibility.harvestUsePercent)
    : 100

  const harvestUseFraction = clamp01(harvestUsePct / 100)

  // Demand side
  const dailyDemandL =
    numPeople > 0 && perPerson > 0 ? numPeople * perPerson : 0
  const annualDemandKL =
    dailyDemandL > 0 ? (dailyDemandL * 365) / 1000 : null

  // Supply side – aligned with finance logic
  const theoreticalHarvestKL = calc.harvestable_kl_yr * harvestUseFraction
  const usableKL =
    annualDemandKL != null
      ? Math.min(theoreticalHarvestKL, annualDemandKL)
      : theoreticalHarvestKL

  // Tank sizing aligned with usable harvest
  const tankCapacityKL = Math.max(2, Math.min(usableKL * 0.1, 25))

  const monthly: MonthlyBalanceRow[] = []
  const tank: TankLevelRow[] = []

  let tankLevelKL = 0

  for (let i = 0; i < 12; i++) {
    const frac = MONTH_RAINFALL_FRACTIONS[i]
    const monthKey = MONTH_KEYS[i]
    const monthLabel = t(`report.monthShort.${monthKey}`)

    const monthHarvestKL = usableKL * frac
    const monthDemandKL =
      dailyDemandL > 0 ? (dailyDemandL * MONTH_DAYS[i]) / 1000 : 0
    const deficitKL = monthHarvestKL - monthDemandKL

    // Tank simulation – SamSamWater-style
    tankLevelKL = Math.min(tankCapacityKL, tankLevelKL + monthHarvestKL)
    const suppliedFromTank = Math.min(tankLevelKL, monthDemandKL)
    tankLevelKL -= suppliedFromTank
    const tankFillPercent =
      tankCapacityKL > 0 ? (tankLevelKL / tankCapacityKL) * 100 : 0

    monthly.push({
      monthKey,
      monthLabel,
      availableKL: monthHarvestKL,
      demandKL: monthDemandKL,
      deficitKL,
    })

    tank.push({
      monthKey,
      monthLabel,
      tankFillPercent,
    })
  }

  const demandCoveragePercent =
    annualDemandKL && annualDemandKL > 0
      ? (usableKL / annualDemandKL) * 100
      : null

  return {
    monthly,
    tank,
    annualDemandKL,
    effectiveUsedKL: usableKL,
    tankCapacityKL,
    demandCoveragePercent,
  }
}

/* ---------- Dynamic dimensions from calculation ---------- */

const computeDesignVolumeM3 = (
  calc: VarshaBandhanCalculation,
  eligibility: EligibilityDoc | null
): number => {
  const harvestUsePct = eligibility?.harvestUsePercent
    ? Number(eligibility.harvestUsePercent)
    : 100
  const harvestUseFraction = clamp01(harvestUsePct / 100)

  // Annual harvest used (1 kL ≈ 1 m³)
  const annualHarvestUsedM3 = calc.harvestable_kl_yr * harvestUseFraction

  // From peak runoff: V = Q * t, with 20 minute design storm
  const peakLps =
    calc.peak_runoff_lps ??
    (calc.peak_runoff_m3_per_hr != null
      ? (calc.peak_runoff_m3_per_hr * 3600) / 1000
      : null)

  const volumeFromPeakM3 =
    peakLps != null ? Math.max((peakLps * 1200) / 1000, 3) : 0 // ≥ 3 m³

  // From annual harvest: design for ~10% of annual usable harvest
  const volumeFromHarvestM3 = annualHarvestUsedM3 * 0.1

  const raw = Math.max(volumeFromPeakM3, volumeFromHarvestM3)

  // Clamp to a sensible range (2–80 m³)
  return Math.max(2, Math.min(raw, 80))
}

const computeRecommendedDimensions = (
  calc: VarshaBandhanCalculation | null,
  eligibility: EligibilityDoc | null
): string => {
  if (!calc) return "—"

  const struct = (calc.recommended_structure || "").toLowerCase()
  const designVolM3 = computeDesignVolumeM3(calc, eligibility)

  // PIT: square pit with depth 2.5 m
  if (struct.includes("pit") && !struct.includes("shaft")) {
    const targetDepth = 2.5
    const baseArea = designVolM3 / targetDepth
    const side = Math.max(1, Math.sqrt(baseArea)) // at least 1 m

    return `${side.toFixed(1)} m × ${side.toFixed(
      1
    )} m × ${targetDepth.toFixed(
      1
    )} m (L×B×D, ≈${designVolM3.toFixed(1)} m³)`
  }

  // TRENCH: 1 m wide, 1.8 m deep, adjust length
  if (struct.includes("trench")) {
    const width = 1.0
    const depth = 1.8
    const length = Math.max(3, designVolM3 / (width * depth))

    return `${length.toFixed(1)} m × ${width.toFixed(
      1
    )} m × ${depth.toFixed(
      1
    )} m (L×B×D, ≈${designVolM3.toFixed(1)} m³)`
  }

  // SHAFT / BOREWELL: 1.0 m dia shaft
  if (struct.includes("shaft") || struct.includes("borewell")) {
    const dia = 1.0
    const area = Math.PI * (dia / 2) ** 2
    const depth = Math.max(8, Math.min(30, designVolM3 / area))

    return `${dia.toFixed(1)} m dia × ${depth.toFixed(
      1
    )} m depth (≈${designVolM3.toFixed(1)} m³)`
  }

  // Fallback: just express volume
  return `Design storage ≈ ${designVolM3.toFixed(1)} m³`
}

/* ----------------- COMPONENT ----------------- */

const Report: React.FC = () => {
  const { t } = useTranslation()
  const [user, userLoading, userError] = useAuthState(auth)
  const userId = user ? user.uid : null

  const [eligibility, setEligibility] = useState<EligibilityDoc | null>(null)
  const [calc, setCalc] = useState<VarshaBandhanCalculation | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [downloading, setDownloading] = useState(false)

  const navigate = useNavigate()
  const reportRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  useEffect(() => {
    const fetchData = async () => {
      if (!userId) {
        setLoading(false)
        return
      }
      setLoading(true)
      setError(null)

      try {
        const eligRef = collection(db, "users", userId, "rwhEligibility")
        const eligSnap = await getDocs(
          query(eligRef, orderBy("createdAt", "desc"), limit(1))
        )
        if (!eligSnap.empty) {
          setEligibility(eligSnap.docs[0].data() as EligibilityDoc)
        } else {
          setEligibility(null)
        }

        const calcRef = collection(
          db,
          "users",
          userId,
          "varshabandhan_calculations"
        )
        const calcSnap = await getDocs(
          query(calcRef, orderBy("createdAt", "desc"), limit(1))
        )
        if (!calcSnap.empty) {
          setCalc(calcSnap.docs[0].data() as VarshaBandhanCalculation)
        } else {
          setCalc(null)
        }
      } catch (e) {
        console.error("Error loading report:", e)
        setError(t("report.loadError"))
      } finally {
        setLoading(false)
      }
    }

    if (!userLoading && !userError) {
      fetchData()
    }
  }, [userId, userLoading, userError, t])

  const decisionText = useMemo(
    () => overallDecisionText(eligibility, calc),
    [eligibility, calc]
  )

  const detailedSummary = useMemo(
    () => overallDetailedSummary(eligibility, calc),
    [eligibility, calc]
  )

  const financeEstimate = useMemo(
    () => computeFinanceEstimate(eligibility, calc, t),
    [eligibility, calc, t]
  )

  const waterBalance = useMemo(
    () => computeWaterBalance(eligibility, calc, t),
    [eligibility, calc, t]
  )

  const dynamicRecommendedDimensions = useMemo(
    () =>
      calc?.recommended_dimensions &&
      calc.recommended_dimensions.trim().length > 0
        ? calc.recommended_dimensions
        : computeRecommendedDimensions(calc, eligibility),
    [calc, eligibility]
  )

  const isRuralContext =
    eligibility &&
    (eligibility.locationContext === "periRural" ||
      eligibility.locationContext === "rural")

  // Aquifer vs GW depth warning
  const aquiferWarning = useMemo(() => {
    if (!calc || calc.gw_depth_m_bgl == null || !calc.principal_aquifer)
      return null

    // Try to pull a number out of the aquifer string if present
    const match = calc.principal_aquifer.match(/(\d+(\.\d+)?)/)
    if (!match) return null

    const aquiferValue = Number(match[1])
    const gwDepth = calc.gw_depth_m_bgl
    if (!isFinite(aquiferValue) || !isFinite(gwDepth)) return null

    if (aquiferValue > gwDepth) {
      return t("report.warnings.aquiferDeeperThanGW")
    }
    return null
  }, [calc, t])

  const handleDownloadReport = async () => {
    if (!reportRef.current || (!eligibility && !calc)) return

    try {
      setDownloading(true)
      const reportElement = reportRef.current
      reportElement.classList.add("report-exporting")

      const canvas = await html2canvas(reportElement, {
        scale: 2,
        useCORS: true,
        scrollY: -window.scrollY, // make sure we capture from top
      })

      const imgData = canvas.toDataURL("image/png")

      const pdf = new jsPDF("p", "mm", "a4")
      const pageWidth = pdf.internal.pageSize.getWidth()
      const pageHeight = pdf.internal.pageSize.getHeight()

      // Scale canvas image to full page width
      const imgWidth = pageWidth
      const imgHeight = (canvas.height * imgWidth) / canvas.width

      let heightLeft = imgHeight
      let position = 0

      // First page
      pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight)
      heightLeft -= pageHeight

      // Additional pages (shift the image up each time)
      while (heightLeft > 0) {
        position = heightLeft - imgHeight
        pdf.addPage()
        pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight)
        heightLeft -= pageHeight
      }

      pdf.save("rainwater-harvesting-report.pdf")
    } catch (err) {
      console.error("Error generating PDF:", err)
      alert(t("report.footer.downloadError"))
    } finally {
      setDownloading(false)
      if (reportRef.current) {
        reportRef.current.classList.remove("report-exporting")
      }
    }
  }

  // ---- LOADING / ERROR STATES ----

  if (userLoading) {
    return (
      <div className="report-page">
        <div className="report-container">
          <div className="report-loading">{t("report.loadingUser")}</div>
        </div>
      </div>
    )
  }

  if (userError) {
    return (
      <div className="report-page">
        <div className="report-container">
          <div className="report-error">
            {t("report.errorLoadingUser")}: {userError.message}
          </div>
        </div>
      </div>
    )
  }

  if (!userId) {
    return (
      <div className="report-page">
        <div className="report-container">
          <div className="report-card report-empty-card">
            <p>{t("report.signInPrompt")}</p>
          </div>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="report-page">
        <div className="report-container">
          <div className="report-loading">
            {t("report.loadingReport")}
          </div>
        </div>
      </div>
    )
  }

  const feasColor = feasibilityChipColor(calc?.feasibility_status)
  const dailyAverageLitres = calc
    ? Math.round((calc.harvestable_kl_yr * 1000) / 365)
    : null

  // Peak runoff: display in m³/hr using peak_runoff_m3_per_hr as primary
  const peakRunoffM3PerHr = calc
    ? calc.peak_runoff_m3_per_hr ??
      (calc.peak_runoff_lps != null
        ? (calc.peak_runoff_lps * 1000) / 3600
        : null)
    : null

  const coveragePercent =
    financeEstimate?.demandCoveragePercent ??
    waterBalance?.demandCoveragePercent ??
    null

  // ---- RENDER ----

  return (
    <div className="report-page">
      <div className="report-container" ref={reportRef}>
        {/* Header / Hero */}
        <header className="report-header">
          <div className="report-header-content">
            <div className="report-header-icon" aria-hidden="true">
              <Droplet className="report-header-icon-svg" />
            </div>
            <h1 className="report-title">{t("report.title")}</h1>
          </div>
        </header>

        {(eligibility || calc) && (
          <div className="report-hero-card">
            <div className="report-hero-main">
              <p className="report-hero-heading">
                {t("report.hero.siteSummaryHeading")}
              </p>
              <p className="report-hero-text">
                {t("report.hero.description")}
              </p>
              <p className="report-hero-text">{decisionText}</p>

              <div className="report-hero-tags">
                {calc && (calc.state || calc.district) && (
                  <span className="pill pill-location">
                    {[calc.district, calc.state].filter(Boolean).join(", ")}
                  </span>
                )}
                {calc && (
                  <span className={`pill pill-feas-${feasColor}`}>
                    {calc.feasibility_status}
                  </span>
                )}
              </div>
            </div>

            {calc && (
              <div className="report-hero-metric">
                <span className="metric-label">
                  {t("report.hero.harvestableLabel")}
                </span>
                <span className="metric-value">
                  {calc.harvestable_kl_yr.toFixed(1)} kL/year
                </span>
                {dailyAverageLitres != null && (
                  <span className="metric-footnote">
                    {t("report.hero.dailyAverage", {
                      value: dailyAverageLitres.toLocaleString(),
                    })}
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {aquiferWarning && (
          <div className="report-warning-card">
            <AlertTriangle className="report-warning-icon" />
            <p className="report-warning-text">{aquiferWarning}</p>
          </div>
        )}

        {error && <p className="report-error">{error}</p>}

        {!eligibility && !calc && (
          <div className="report-card report-empty-card">
            <p>{t("report.empty.noData")}</p>
            <div className="report-actions">
              <button
                className="report-button"
                onClick={() => navigate("/calculator")}
              >
                {t("report.empty.eligibilityButton")}
              </button>
              <button
                className="report-button secondary"
                onClick={() => navigate("/calculator")}
              >
                {t("report.empty.calculatorButton")}
              </button>
            </div>
          </div>
        )}

        {(eligibility || calc) && (
          <>
            {/* Overall Decision */}
            <section className="report-section">
              <span className="report-section-title">
                {t("report.sections.overallAssessment.title")}
              </span>
              <div className="report-card">
                <div className="report-summary-top">
                  <div className="report-pill-group">
                    {eligibility && (
                      <span className="pill pill-eligibility">
                        {eligibilityLabel(eligibility.eligibilityCategory)}
                      </span>
                    )}
                    {calc && (
                      <span className={`pill pill-feas-${feasColor}`}>
                        {calc.feasibility_status}
                      </span>
                    )}
                  </div>
                </div>
                <p className="report-summary-text">
                  {detailedSummary || decisionText}
                </p>
              </div>

              {/* Eligibility note moved here, just below Overall Assessment */}
              {eligibility && (
                <div className="report-card report-note">
                  <p>
                    <strong>{t("report.labels.eligibilityLabel")}</strong>{" "}
                    {eligibilityLabel(eligibility.eligibilityCategory)}
                  </p>
                  <p className="report-footnote">
                    {t("report.eligibilityFootnote")}
                  </p>
                </div>
              )}
            </section>

            {/* Water balance graphs */}
            {waterBalance && (
              <section className="report-section">
                <span className="report-section-title">
                  {t("report.sections.waterBalance.title")}
                </span>
                <div className="report-grid">
                  {/* Monthly availability vs demand */}
                  <div className="report-card">
                    <h3 className="report-card-title">
                      {t("report.cards.waterBalance.availabilityVsDemandTitle")}
                    </h3>

                    <ResponsiveContainer width="100%" height={260}>
                      <BarChart
                        data={waterBalance.monthly}
                        margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                        <XAxis
                          dataKey="monthLabel"
                          tick={{ fill: "#4B5563", fontSize: 11 }}
                          tickLine={false}
                          axisLine={{ stroke: "#D1D5DB" }}
                        />
                        <YAxis
                          tick={{ fill: "#4B5563", fontSize: 11 }}
                          axisLine={{ stroke: "#D1D5DB" }}
                          tickLine={false}
                          label={{
                            value: t("report.charts.yAxisKL"),
                            angle: -90,
                            position: "insideLeft",
                            offset: 10,
                            style: {
                              fill: "#4B5563",
                              fontSize: 11,
                              fontWeight: 500,
                            },
                          }}
                        />
                        <RechartsTooltip
                          cursor={{ fill: "rgba(148, 163, 184, 0.12)" }}
                          contentStyle={{
                            backgroundColor: "#FFFFFF",
                            borderRadius: 8,
                            border: "1px solid #E5E7EB",
                            boxShadow: "0 10px 15px rgba(15, 23, 42, 0.08)",
                            fontSize: 12,
                          }}
                        />
                        <Legend
                          verticalAlign="top"
                          wrapperStyle={{ paddingBottom: 8 }}
                          formatter={(value: string) => (
                            <span
                              style={{ color: "#374151", fontSize: 12 }}
                            >
                              {value}
                            </span>
                          )}
                        />
                        <Bar
                          dataKey="availableKL"
                          name={t("report.charts.availableLabel")}
                          fill="#2563EB"
                          radius={[4, 4, 0, 0]}
                          maxBarSize={22}
                        />
                        <Bar
                          dataKey="demandKL"
                          name={t("report.charts.demandLabel")}
                          fill="#16A34A"
                          radius={[4, 4, 0, 0]}
                          maxBarSize={22}
                        />
                      </BarChart>
                    </ResponsiveContainer>

                    <p className="report-footnote">
                      {t("report.charts.waterBalanceFootnote")}
                    </p>
                  </div>

                  {/* Simulated tank filling */}
                  <div className="report-card">
                    <h3 className="report-card-title">
                      {t("report.cards.waterBalance.tankLevelTitle")}
                    </h3>

                    <ResponsiveContainer width="100%" height={260}>
                      <AreaChart
                        data={waterBalance.tank}
                        margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                      >
                        <defs>
                          <linearGradient
                            id="tankFillGradient"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="0%"
                              stopColor="#2563EB"
                              stopOpacity={0.65}
                            />
                            <stop
                              offset="100%"
                              stopColor="#2563EB"
                              stopOpacity={0.05}
                            />
                          </linearGradient>
                        </defs>

                        <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                        <XAxis
                          dataKey="monthLabel"
                          tick={{ fill: "#4B5563", fontSize: 11 }}
                          tickLine={false}
                          axisLine={{ stroke: "#D1D5DB" }}
                        />
                        <YAxis
                          unit="%"
                          domain={[0, 100]}
                          tick={{ fill: "#4B5563", fontSize: 11 }}
                          tickLine={false}
                          axisLine={{ stroke: "#D1D5DB" }}
                          label={{
                            value: t("report.charts.yAxisTank"),
                            angle: -90,
                            position: "insideLeft",
                            offset: 10,
                            style: {
                              fill: "#4B5563",
                              fontSize: 11,
                              fontWeight: 500,
                            },
                          }}
                        />
                        <RechartsTooltip
                          cursor={{ stroke: "#93C5FD", strokeWidth: 1 }}
                          contentStyle={{
                            backgroundColor: "#FFFFFF",
                            borderRadius: 8,
                            border: "1px solid #E5E7EB",
                            boxShadow: "0 10px 15px rgba(15, 23, 42, 0.08)",
                            fontSize: 12,
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="tankFillPercent"
                          name={t("report.charts.tankLevelLabel")}
                          stroke="#2563EB"
                          strokeWidth={2}
                          fill="url(#tankFillGradient)"
                          dot={false}
                          activeDot={{ r: 4 }}
                        />
                      </AreaChart>
                    </ResponsiveContainer>

                    <p className="report-footnote">
                      {t("report.charts.tankLevelFootnote", {
                        capacity:
                          waterBalance.tankCapacityKL != null
                            ? waterBalance.tankCapacityKL.toFixed(1)
                            : "—",
                      })}
                    </p>
                  </div>
                </div>
              </section>
            )}

            {/* Location & Hydrology */}
            {calc && (
              <section className="report-section">
                <span className="report-section-title">
                  {t("report.sections.siteParams.title")}
                </span>
                <div className="report-grid">
                  <div className="report-card">
                    <h3 className="report-card-title">
                      {t("report.cards.location.title")}
                    </h3>
                    <ul className="report-list">
                      <li>
                        <strong>
                          {t("report.cards.location.stateLabel")}
                        </strong>
                        {calc.state || t("report.placeholders.notAvailable")}
                      </li>
                      <li>
                        <strong>
                          {t("report.cards.location.districtLabel")}
                        </strong>
                        {calc.district || t("report.placeholders.notAvailable")}
                      </li>
                      <li>
                        <strong>
                          {t("report.cards.location.coordinatesLabel")}
                        </strong>
                        {calc.lat.toFixed(5)}, {calc.lon.toFixed(5)}
                      </li>
                    </ul>
                  </div>

                  <div className="report-card">
                    <h3 className="report-card-title">
                      {t("report.cards.roofRain.title")}
                    </h3>
                    <ul className="report-list">
                      <li>
                        <strong>
                          {t("report.cards.roofRain.roofAreaLabel")}
                        </strong>
                        {calc.area_m2.toFixed(1)} m²
                      </li>
                      <li>
                        <strong>
                          {t("report.cards.roofRain.rainfallLabel")}
                        </strong>
                        {calc.annual_rain_mm.toFixed(0)} mm/yr
                      </li>
                      <li>
                        <strong>
                          {t("report.cards.roofRain.harvestableLabel")}
                        </strong>
                        {calc.harvestable_kl_yr.toFixed(1)} kL/yr
                      </li>
                      <li>
                        <strong>
                          {t("report.cards.roofRain.roofRunoffLabel")}
                        </strong>
                        {calc.roof_runoff_kl_yr != null
                          ? `${calc.roof_runoff_kl_yr.toFixed(1)} kL/yr`
                          : t("report.placeholders.notAvailable")}
                      </li>
                      <li>
                        <strong>
                          {t("report.cards.roofRain.peakRunoffLabel")}
                        </strong>
                        {peakRunoffM3PerHr != null
                          ? `${peakRunoffM3PerHr.toFixed(2)} m³/hr`
                          : t("report.placeholders.notAvailable")}
                      </li>
                    </ul>
                  </div>

                  <div className="report-card">
                    <h3 className="report-card-title">
                      {t("report.cards.terrain.title")}
                    </h3>
                    <ul className="report-list">
                      <li>
                        <strong>
                          {t("report.cards.terrain.slopeLabel")}
                        </strong>
                        {calc.slope_percent.toFixed(1)}%
                      </li>
                      <li>
                        <strong>
                          {t("report.cards.terrain.hydroSettingLabel")}
                        </strong>
                        {calc.hydro_setting}
                      </li>
                      <li>
                        <strong>
                          {t("report.cards.terrain.aquiferLabel")}
                        </strong>
                        {calc.principal_aquifer}
                      </li>
                      <li>
                        <strong>
                          {t("report.cards.terrain.soilTypeLabel")}
                        </strong>
                        {calc.soil_type ||
                          t("report.placeholders.notAvailable")}
                      </li>
                      <li>
                        <strong>
                          {t("report.cards.terrain.gwDepthLabel")}
                        </strong>
                        {calc.gw_depth_m_bgl != null
                          ? `${calc.gw_depth_m_bgl.toFixed(1)} m bgl`
                          : t("report.placeholders.notAvailable")}
                        {calc.gw_depth_source && (
                          <span className="report-footnote">
                            ({calc.gw_depth_source})
                          </span>
                        )}
                      </li>
                    </ul>
                  </div>

                  <div className="report-card">
                    <h3 className="report-card-title">
                      {t("report.cards.structure.title")}
                    </h3>
                    <ul className="report-list">
                      <li>
                        <strong>
                          {t("report.cards.structure.typeLabel")}
                        </strong>
                        {calc.recommended_structure}
                      </li>
                      <li>
                        <strong>
                          {t("report.cards.structure.dimensionsLabel")}
                        </strong>
                        {dynamicRecommendedDimensions}
                      </li>
                      <li>
                        <strong>
                          {t("report.cards.structure.feasibilityLabel")}
                        </strong>
                        {calc.feasibility_status}
                      </li>
                    </ul>
                  </div>
                </div>
              </section>
            )}

            {/* Eligibility Answers + Water Demand */}
            {eligibility && (
              <section className="report-section">
                <span className="report-section-title">
                  {t("report.sections.eligibility.title")}
                </span>

                {/* 2-column grid: first four cards */}
                <div className="report-grid">
                  <div className="report-card">
                    <h3 className="report-card-title">
                      {t("report.cards.context.title")}
                    </h3>
                    <ul className="report-list">
                      <li>
                        <strong>
                          {t("report.cards.context.siteSettingLabel")}
                        </strong>
                        {prettyLocationContext(eligibility.locationContext)}
                      </li>
                      <li>
                        <strong>
                          {t(
                            "report.cards.context.rechargePermissionLabel"
                          )}
                        </strong>
                        {prettyRechargeLegallyAllowed(
                          eligibility.rechargeLegallyAllowed
                        )}
                      </li>
                      <li>
                        <strong>
                          {t(
                            "report.cards.context.primaryObjectiveLabel"
                          )}
                        </strong>
                        {prettyMainGoal(eligibility.mainGoal)}
                      </li>
                    </ul>
                  </div>

                  <div className="report-card">
                    <h3 className="report-card-title">
                      {t("report.cards.roofUse.title")}
                    </h3>
                    <ul className="report-list">
                      <li>
                        <strong>
                          {t("report.cards.roofUse.roofSurfaceLabel")}
                        </strong>
                        {prettyRoofSurface(eligibility.roofSurface)}
                      </li>
                      <li>
                        <strong>
                          {t("report.cards.roofUse.roofUseLabel")}
                        </strong>
                        {prettyRoofUse(eligibility.roofUse)}
                      </li>
                      <li>
                        <strong>
                          {t(
                            "report.cards.roofUse.roofMaterialLabel"
                          )}
                        </strong>
                        {prettyRoofMaterial(eligibility.roofMaterial)}
                      </li>
                      <li>
                        <strong>
                          {t("report.cards.roofUse.waterUseTypeLabel")}
                        </strong>
                        {prettyOkNonPotableUse(eligibility.okNonPotableUse)}
                      </li>
                    </ul>
                  </div>

                  <div className="report-card">
                    <h3 className="report-card-title">
                      {t("report.cards.space.title")}
                    </h3>
                    <ul className="report-list">
                      <li>
                        <strong>
                          {t("report.cards.space.openAreaLabel")}
                        </strong>
                        {prettyOpenGroundSpace(eligibility.openGroundSpace)}
                      </li>
                      <li>
                        <strong>
                          {t("report.cards.space.tankSpaceLabel")}
                        </strong>
                        {prettyStorageTankSpace(
                          eligibility.storageTankSpace
                        )}
                      </li>
                    </ul>
                  </div>

                  <div className="report-card">
                    <h3 className="report-card-title">
                      {t("report.cards.sanitation.title")}
                    </h3>
                    <ul className="report-list">
                      <li>
                        <strong>
                          {t(
                            "report.cards.sanitation.septicDistanceLabel"
                          )}
                        </strong>
                        {prettySepticProximity(eligibility.septicProximity)}
                      </li>
                      <li>
                        <strong>
                          {t("report.cards.sanitation.sewerLineLabel")}
                        </strong>
                        {prettySewerOnLine(eligibility.sewerOnLine)}
                      </li>
                    </ul>
                  </div>
                </div>

                {/* Full-width card: WATER DEMAND & USE */}
                <div className="report-card report-card-demand">
                  <h3 className="report-card-title">
                    {t("report.cards.demand.title")}
                  </h3>
                  <ul className="report-list">
                    <li>
                      <strong>
                        {t("report.cards.demand.numPeopleLabel")}
                      </strong>
                      {eligibility.numPeople ||
                        t("report.placeholders.notAvailable")}
                    </li>
                    <li>
                      <strong>
                        {t("report.cards.demand.avgDemandLabel")}
                      </strong>
                      {eligibility.avgWaterDemand
                        ? `${eligibility.avgWaterDemand} L/person/day`
                        : t("report.placeholders.notAvailable")}
                    </li>
                    <li>
                      <strong>
                        {t(
                          "report.cards.demand.harvestUsePercentLabel"
                        )}
                      </strong>
                      {eligibility.harvestUsePercent
                        ? `${eligibility.harvestUsePercent}%`
                        : t("report.placeholders.notAvailable")}
                    </li>
                    <li>
                      <strong>
                        {t("report.cards.demand.primarySourceLabel")}
                      </strong>
                      {prettyPrimaryWaterSource(
                        eligibility.primaryWaterSource
                      )}
                    </li>
                  </ul>
                </div>
              </section>
            )}

            {/* Financial Overview */}
            {financeEstimate && (
              <section className="report-section">
                <span className="report-section-title">
                  {t("report.sections.finance.title")}
                </span>

                {/* Urban / general */}
                {!isRuralContext && (
                  <div className="report-card">
                    <h3 className="report-card-title">
                      {t("report.finance.cardTitle")}
                    </h3>
                    <ul className="report-list">
                      <li>
                        <strong>
                          {t("report.finance.oneTimeCostLabel")}
                        </strong>
                        {formatINR(financeEstimate.capexLow)} –{" "}
                        {formatINR(financeEstimate.capexHigh)}
                      </li>
                      <li>
                        <strong>
                          {t("report.finance.yearlySavingLabel")}
                        </strong>
                        {formatINR(financeEstimate.annualSavingsLow)} –{" "}
                        {formatINR(financeEstimate.annualSavingsHigh)}
                      </li>
                      <li>
                        <strong>
                          {t("report.finance.paybackLabel")}
                        </strong>
                        {financeEstimate.paybackBestYears &&
                        financeEstimate.paybackConservativeYears
                          ? `${financeEstimate.paybackBestYears.toFixed(
                              1
                            )} – ${financeEstimate.paybackConservativeYears.toFixed(
                              1
                            )} years`
                          : t("report.finance.paybackFallback")}
                      </li>
                      {coveragePercent != null && (
                        <li>
                          <strong>
                            {t("report.finance.coverageLabel")}
                          </strong>
                          {coveragePercent.toFixed(0)}%
                        </li>
                      )}
                    </ul>
                    <p className="report-footnote">
                      {financeEstimate.notes}{" "}
                      {t("report.finance.extraFootnote")}
                    </p>
                  </div>
                )}

                {/* Rural – finance + PM-KUSUM block */}
                {isRuralContext && (
                  <div className="report-grid">
                    <div className="report-card">
                      <h3 className="report-card-title">
                        {t("report.finance.cardTitle")}
                      </h3>
                      <ul className="report-list">
                        <li>
                          <strong>
                            {t("report.finance.oneTimeCostLabel")}
                          </strong>
                          {formatINR(financeEstimate.capexLow)} –{" "}
                          {formatINR(financeEstimate.capexHigh)}
                        </li>
                        <li>
                          <strong>
                            {t("report.finance.yearlySavingLabel")}
                          </strong>
                          {formatINR(financeEstimate.annualSavingsLow)} –{" "}
                          {formatINR(financeEstimate.annualSavingsHigh)}
                        </li>
                        <li>
                          <strong>
                            {t("report.finance.paybackLabel")}
                          </strong>
                          {financeEstimate.paybackBestYears &&
                          financeEstimate.paybackConservativeYears
                            ? `${financeEstimate.paybackBestYears.toFixed(
                                1
                              )} – ${financeEstimate.paybackConservativeYears.toFixed(
                                1
                              )} years`
                            : t("report.finance.paybackFallback")}
                        </li>
                        {coveragePercent != null && (
                          <li>
                            <strong>
                              {t("report.finance.coverageLabel")}
                            </strong>
                            {coveragePercent.toFixed(0)}%
                          </li>
                        )}
                      </ul>
                      <p className="report-footnote">
                        {financeEstimate.notes}{" "}
                        {t("report.finance.extraFootnote")}
                      </p>
                    </div>

                    <div className="report-card">
                      <h3 className="report-card-title">
                        {t("report.pmKusum.title")}
                      </h3>
                      <p className="report-summary-text">
                        {t("report.pmKusum.intro")}
                      </p>

                      <ul className="kusum-list">
                        <li className="kusum-item">
                          <span className="kusum-item-title">
                            {t("report.pmKusum.whoTitle")}
                          </span>
                          <span className="kusum-item-text">
                            {t("report.pmKusum.whoText")}
                          </span>
                        </li>

                        <li className="kusum-item">
                          <span className="kusum-item-title">
                            {t("report.pmKusum.benefitTitle")}
                          </span>
                          <span className="kusum-item-text">
                            {t("report.pmKusum.benefitText")}
                          </span>
                        </li>

                        <li className="kusum-item">
                          <span className="kusum-item-title">
                            {t("report.pmKusum.linkTitle")}
                          </span>
                          <span className="kusum-item-text">
                            {t("report.pmKusum.linkText")}
                          </span>
                        </li>

                        <li className="kusum-item">
                          <span className="kusum-item-title">
                            {t("report.pmKusum.nextStepsTitle")}
                          </span>
                          <span className="kusum-item-text">
                            {t("report.pmKusum.nextStepsText")}
                          </span>
                        </li>
                      </ul>

                      <p className="report-footnote">
                        {t("report.pmKusum.footnote")}
                      </p>
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* Extra: Next steps / checklist card */}
            {(eligibility || calc) && (
              <section className="report-section">
                <span className="report-section-title">
                  {t("report.sections.actions.title")}
                </span>
                <div className="report-card">
                  <h3 className="report-card-title">
                    {t("report.actions.checklist.title")}
                  </h3>
                  <ul className="report-list">
                    <li>{t("report.actions.checklist.item1")}</li>
                    <li>{t("report.actions.checklist.item2")}</li>
                    <li>{t("report.actions.checklist.item3")}</li>
                    <li>{t("report.actions.checklist.item4")}</li>
                  </ul>
                </div>
              </section>
            )}

            {/* Footer / Download */}
            <section className="report-section">
              <div className="report-card report-footer-card">
                <p className="report-disclaimer">
                  {t("report.footer.disclaimer")}
                </p>
                <div className="report-footer-actions">
                  <button
                    className="report-button report-download-button"
                    type="button"
                    onClick={handleDownloadReport}
                    disabled={downloading}
                  >
                    {downloading
                      ? t("report.footer.downloading")
                      : t("report.footer.downloadButton")}
                  </button>
                </div>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  )
}

export default Report