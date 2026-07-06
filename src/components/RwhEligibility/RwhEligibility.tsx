import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Zap, Droplets } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import "./RwhEligibility.css";
import { useTranslation } from "react-i18next";

// Firebase Imports
import { auth, db } from "../../firebase";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";

// -------- Schema based on more logical, real-world questions --------

const eligibilitySchema = z.object({
  // Context
  locationContext: z.string().min(1, "Please select where your site is"),
  rechargeLegallyAllowed: z.string().min(1, "Please select an option"),

  // Catchment & water quality
  roofSurface: z.string().min(1, "Please select surface type"),
  roofUse: z.string().min(1, "Please select usage type"),
  okNonPotableUse: z.string().min(1, "Please select an option"),

  // Roof / catchment material
  roofMaterial: z.string().min(1, "Please select roof / catchment material"),

  // Primary water source today
  primaryWaterSource: z
    .string()
    .min(1, "Please select your primary source of water"),

  // Water demand inputs
  numPeople: z
    .string()
    .min(1, "Please enter the number of people using the water"),
  avgWaterDemand: z
    .string()
    .min(1, "Please enter the average water demand per person per day"),

  // Space
  openGroundSpace: z.string().min(1, "Please select open ground space"),
  storageTankSpace: z.string().min(1, "Please select storage space"),

  // Safety
  septicProximity: z.string().min(1, "Please select septic tank distance"),
  sewerOnLine: z.string().min(1, "Please select sewer/drain info"),

  // Intent
  mainGoal: z.string().min(1, "Please select your main goal"),

  // NEW – percentage of harvestable volume the user wants to use
  harvestUsePercent: z
    .string()
    .min(1, "Please enter the percentage of harvestable volume to use")
    .refine((value) => {
      const num = Number(value);
      return !Number.isNaN(num) && num >= 0 && num <= 100;
    }, "Please enter a value between 0 and 100"),
});

type EligibilityFormData = z.infer<typeof eligibilitySchema>;

type EligibilityCategory = "rechargePossible" | "storageOnly" | "notRecommended";

interface EligibilityData extends EligibilityFormData {
  eligibilityCategory: EligibilityCategory;
  timestamp: any;
  createdAt: number;
}

// -------- Simple logic to compute eligibility from answers --------

const computeEligibilityCategory = (
  data: EligibilityFormData
): EligibilityCategory => {
  const {
    rechargeLegallyAllowed,
    roofSurface,
    roofUse,
    openGroundSpace,
    storageTankSpace,
    septicProximity,
    sewerOnLine,
  } = data;

  const rechargeLegallyBlocked = rechargeLegallyAllowed === "no";

  const roofBlocksRecharge =
    roofSurface === "bitumenChemical" || roofUse === "industrial";

  const safetyBlocksRecharge =
    septicProximity === "within3" || sewerOnLine === "yes";

  const hasGroundSpaceForRecharge =
    (openGroundSpace === "small" || openGroundSpace === "comfortable") &&
    !rechargeLegallyBlocked &&
    !roofBlocksRecharge &&
    !safetyBlocksRecharge;

  const hasStorageSpace =
    storageTankSpace === "smallDrums" ||
    storageTankSpace === "oneThousand" ||
    storageTankSpace === "twoThousandPlus";

  if (hasGroundSpaceForRecharge) {
    return "rechargePossible";
  }

  if (hasStorageSpace) {
    return "storageOnly";
  }

  return "notRecommended";
};

const RwhEligibility: React.FC = () => {
  const { t } = useTranslation();
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState<boolean>(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const [user, userLoadingAuth, userErrorAuth] = useAuthState(auth);
  const userId = user ? user.uid : null;

  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<EligibilityFormData>({
    resolver: zodResolver(eligibilitySchema),
  });

  const onSubmit = async (data: EligibilityFormData) => {
    if (!userId) {
      setSubmissionError(t("rwhEligibilityPage.errors.notAuthenticated"));
      console.error("Error: User is not authenticated.");
      return;
    }

    setLoading(true);
    setSubmissionError(null);
    setSuccess(false);

    try {
      const eligibilityCategory = computeEligibilityCategory(data);

      const payload: EligibilityData = {
        ...data,
        eligibilityCategory,
        timestamp: serverTimestamp(),
        createdAt: Date.now(),
      };

      await addDoc(
        collection(db, "users", userId, "rwhEligibility"),
        payload
      );

      setSuccess(true);
      navigate("/report");
    } catch (error: any) {
      console.error("Error saving eligibility data:", error);
      setSubmissionError(t("rwhEligibilityPage.errors.saveFailed"));
    } finally {
      setLoading(false);
    }
  };

  if (userLoadingAuth) {
    return <div>{t("common.loading")}</div>;
  }

  if (userErrorAuth) {
    return (
      <div>
        {t("common.errorPrefix")} {userErrorAuth.message}
      </div>
    );
  }

  return (
    <div className="consumption-calculator min-h-screen bg-gradient">
      <div className="container">
        <div className="card">
          <header className="card-header">
            <div className="header-content">
              <Droplets className="icon" />
              <h1 className="card-title">
                {t("rwhEligibilityPage.title")}
              </h1>
            </div>
            <p className="card-description">
              {t("rwhEligibilityPage.description")}
            </p>
          </header>

          <main className="card-content">
            <form
              onSubmit={handleSubmit(onSubmit)}
              className="form eligibility-form"
            >
              {/* GRID 1 – Site context */}
              <div className="form-grid">
                <div className="form-group">
                  <label htmlFor="locationContext">
                    {t("rwhEligibilityPage.fields.locationContext.label")}
                  </label>
                  <select
                    id="locationContext"
                    className={`input ${
                      errors.locationContext ? "input-error" : ""
                    }`}
                    {...register("locationContext")}
                  >
                    <option value="">{t("common.selectOne")}</option>
                    <option value="denseUrban">
                      {t(
                        "rwhEligibilityPage.fields.locationContext.options.denseUrban"
                      )}
                    </option>
                    <option value="urban">
                      {t(
                        "rwhEligibilityPage.fields.locationContext.options.urban"
                      )}
                    </option>
                    <option value="periRural">
                      {t(
                        "rwhEligibilityPage.fields.locationContext.options.periRural"
                      )}
                    </option>
                  </select>
                  {errors.locationContext && (
                    <p className="error-message">
                      {errors.locationContext.message}
                    </p>
                  )}
                </div>

                <div className="form-group">
                  <label htmlFor="rechargeLegallyAllowed">
                    {t(
                      "rwhEligibilityPage.fields.rechargeLegallyAllowed.label"
                    )}
                  </label>
                  <select
                    id="rechargeLegallyAllowed"
                    className={`input ${
                      errors.rechargeLegallyAllowed ? "input-error" : ""
                    }`}
                    {...register("rechargeLegallyAllowed")}
                  >
                    <option value="">{t("common.selectOne")}</option>
                    <option value="yes">
                      {t(
                        "rwhEligibilityPage.fields.rechargeLegallyAllowed.options.yes"
                      )}
                    </option>
                    <option value="no">
                      {t(
                        "rwhEligibilityPage.fields.rechargeLegallyAllowed.options.no"
                      )}
                    </option>
                    <option value="notSure">
                      {t(
                        "rwhEligibilityPage.fields.rechargeLegallyAllowed.options.notSure"
                      )}
                    </option>
                  </select>
                  {errors.rechargeLegallyAllowed && (
                    <p className="error-message">
                      {errors.rechargeLegallyAllowed.message}
                    </p>
                  )}
                </div>
              </div>

              {/* GRID 2 – Catchment surface & use */}
              <div className="form-grid">
                <div className="form-group">
                  <label htmlFor="roofSurface">
                    {t("rwhEligibilityPage.fields.roofSurface.label")}
                  </label>
                  <select
                    id="roofSurface"
                    className={`input ${
                      errors.roofSurface ? "input-error" : ""
                    }`}
                    {...register("roofSurface")}
                  >
                    <option value="">{t("common.selectOne")}</option>
                    <option value="plainPaint">
                      {t(
                        "rwhEligibilityPage.fields.roofSurface.options.plainPaint"
                      )}
                    </option>
                    <option value="waterproofing">
                      {t(
                        "rwhEligibilityPage.fields.roofSurface.options.waterproofing"
                      )}
                    </option>
                    <option value="bitumenChemical">
                      {t(
                        "rwhEligibilityPage.fields.roofSurface.options.bitumenChemical"
                      )}
                    </option>
                  </select>
                  {errors.roofSurface && (
                    <p className="error-message">
                      {errors.roofSurface.message}
                    </p>
                  )}
                </div>

                <div className="form-group">
                  <label htmlFor="roofUse">
                    {t("rwhEligibilityPage.fields.roofUse.label")}
                  </label>
                  <select
                    id="roofUse"
                    className={`input ${
                      errors.roofUse ? "input-error" : ""
                    }`}
                    {...register("roofUse")}
                  >
                    <option value="">{t("common.selectOne")}</option>
                    <option value="residential">
                      {t(
                        "rwhEligibilityPage.fields.roofUse.options.residential"
                      )}
                    </option>
                    <option value="parking">
                      {t(
                        "rwhEligibilityPage.fields.roofUse.options.parking"
                      )}
                    </option>
                    <option value="industrial">
                      {t(
                        "rwhEligibilityPage.fields.roofUse.options.industrial"
                      )}
                    </option>
                  </select>
                  {errors.roofUse && (
                    <p className="error-message">
                      {errors.roofUse.message}
                    </p>
                  )}
                </div>
              </div>

              {/* GRID 2b – Roof / catchment material & primary water source */}
              <div className="form-grid">
                <div className="form-group">
                  <label htmlFor="roofMaterial">
                    {t("rwhEligibilityPage.fields.roofMaterial.label")}
                  </label>
                  <select
                    id="roofMaterial"
                    className={`input ${
                      errors.roofMaterial ? "input-error" : ""
                    }`}
                    {...register("roofMaterial")}
                  >
                    <option value="">{t("common.selectOne")}</option>
                    <option value="metal">
                      {t(
                        "rwhEligibilityPage.fields.roofMaterial.options.metal"
                      )}
                    </option>
                    <option value="tiles">
                      {t(
                        "rwhEligibilityPage.fields.roofMaterial.options.tiles"
                      )}
                    </option>
                    <option value="flat">
                      {t(
                        "rwhEligibilityPage.fields.roofMaterial.options.flat"
                      )}
                    </option>
                    <option value="thatched">
                      {t(
                        "rwhEligibilityPage.fields.roofMaterial.options.thatched"
                      )}
                    </option>
                    <option value="grass">
                      {t(
                        "rwhEligibilityPage.fields.roofMaterial.options.grass"
                      )}
                    </option>
                    <option value="other">
                      {t(
                        "rwhEligibilityPage.fields.roofMaterial.options.other"
                      )}
                    </option>
                  </select>
                  {errors.roofMaterial && (
                    <p className="error-message">
                      {errors.roofMaterial.message}
                    </p>
                  )}
                </div>

                <div className="form-group">
                  <label htmlFor="primaryWaterSource">
                    {t(
                      "rwhEligibilityPage.fields.primaryWaterSource.label"
                    )}
                  </label>
                  <select
                    id="primaryWaterSource"
                    className={`input ${
                      errors.primaryWaterSource ? "input-error" : ""
                    }`}
                    {...register("primaryWaterSource")}
                  >
                    <option value="">{t("common.selectOne")}</option>
                    <option value="piped">
                      {t(
                        "rwhEligibilityPage.fields.primaryWaterSource.options.piped"
                      )}
                    </option>
                    <option value="borewell">
                      {t(
                        "rwhEligibilityPage.fields.primaryWaterSource.options.borewell"
                      )}
                    </option>
                    <option value="tanker">
                      {t(
                        "rwhEligibilityPage.fields.primaryWaterSource.options.tanker"
                      )}
                    </option>
                    <option value="mixed">
                      {t(
                        "rwhEligibilityPage.fields.primaryWaterSource.options.mixed"
                      )}
                    </option>
                  </select>
                  {errors.primaryWaterSource && (
                    <p className="error-message">
                      {errors.primaryWaterSource.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="okNonPotableUse">
                  {t("rwhEligibilityPage.fields.okNonPotableUse.label")}
                </label>
                <select
                  id="okNonPotableUse"
                  className={`input ${
                    errors.okNonPotableUse ? "input-error" : ""
                  }`}
                  {...register("okNonPotableUse")}
                >
                  <option value="">{t("common.selectOne")}</option>
                  <option value="yes">
                    {t(
                      "rwhEligibilityPage.fields.okNonPotableUse.options.yes"
                    )}
                  </option>
                  <option value="no">
                    {t(
                      "rwhEligibilityPage.fields.okNonPotableUse.options.no"
                    )}
                  </option>
                </select>
                {errors.okNonPotableUse && (
                  <p className="error-message">
                    {errors.okNonPotableUse.message}
                  </p>
                )}
              </div>

              {/* GRID 3 – Water demand */}
              <div className="form-grid">
                <div className="form-group">
                  <label htmlFor="numPeople">
                    {t("rwhEligibilityPage.fields.numPeople.label")}
                  </label>
                  <input
                    id="numPeople"
                    type="number"
                    min={0}
                    className={`input ${
                      errors.numPeople ? "input-error" : ""
                    }`}
                    {...register("numPeople")}
                  />
                  {errors.numPeople && (
                    <p className="error-message">
                      {errors.numPeople.message}
                    </p>
                  )}
                </div>

                <div className="form-group">
                  <label htmlFor="avgWaterDemand">
                    {t(
                      "rwhEligibilityPage.fields.avgWaterDemand.label"
                    )}
                  </label>
                  <input
                    id="avgWaterDemand"
                    type="number"
                    min={0}
                    className={`input ${
                      errors.avgWaterDemand ? "input-error" : ""
                    }`}
                    {...register("avgWaterDemand")}
                  />
                  {errors.avgWaterDemand && (
                    <p className="error-message">
                      {errors.avgWaterDemand.message}
                    </p>
                  )}
                </div>
              </div>

              {/* GRID 4 – Space */}
              <div className="form-grid">
                <div className="form-group">
                  <label htmlFor="openGroundSpace">
                    {t(
                      "rwhEligibilityPage.fields.openGroundSpace.label"
                    )}
                  </label>
                  <select
                    id="openGroundSpace"
                    className={`input ${
                      errors.openGroundSpace ? "input-error" : ""
                    }`}
                    {...register("openGroundSpace")}
                  >
                    <option value="">{t("common.selectOne")}</option>
                    <option value="none">
                      {t(
                        "rwhEligibilityPage.fields.openGroundSpace.options.none"
                      )}
                    </option>
                    <option value="verySmall">
                      {t(
                        "rwhEligibilityPage.fields.openGroundSpace.options.verySmall"
                      )}
                    </option>
                    <option value="small">
                      {t(
                        "rwhEligibilityPage.fields.openGroundSpace.options.small"
                      )}
                    </option>
                    <option value="comfortable">
                      {t(
                        "rwhEligibilityPage.fields.openGroundSpace.options.comfortable"
                      )}
                    </option>
                  </select>
                  {errors.openGroundSpace && (
                    <p className="error-message">
                      {errors.openGroundSpace.message}
                    </p>
                  )}
                </div>

                <div className="form-group">
                  <label htmlFor="storageTankSpace">
                    {t(
                      "rwhEligibilityPage.fields.storageTankSpace.label"
                    )}
                  </label>
                  <select
                    id="storageTankSpace"
                    className={`input ${
                      errors.storageTankSpace ? "input-error" : ""
                    }`}
                    {...register("storageTankSpace")}
                  >
                    <option value="">{t("common.selectOne")}</option>
                    <option value="none">
                      {t(
                        "rwhEligibilityPage.fields.storageTankSpace.options.none"
                      )}
                    </option>
                    <option value="smallDrums">
                      {t(
                        "rwhEligibilityPage.fields.storageTankSpace.options.smallDrums"
                      )}
                    </option>
                    <option value="oneThousand">
                      {t(
                        "rwhEligibilityPage.fields.storageTankSpace.options.oneThousand"
                      )}
                    </option>
                    <option value="twoThousandPlus">
                      {t(
                        "rwhEligibilityPage.fields.storageTankSpace.options.twoThousandPlus"
                      )}
                    </option>
                  </select>
                  {errors.storageTankSpace && (
                    <p className="error-message">
                      {errors.storageTankSpace.message}
                    </p>
                  )}
                </div>
              </div>

              {/* GRID 5 – Safety near sanitation / drains */}
              <div className="form-grid">
                <div className="form-group">
                  <label htmlFor="septicProximity">
                    {t(
                      "rwhEligibilityPage.fields.septicProximity.label"
                    )}
                  </label>
                  <select
                    id="septicProximity"
                    className={`input ${
                      errors.septicProximity ? "input-error" : ""
                    }`}
                    {...register("septicProximity")}
                  >
                    <option value="">{t("common.selectOne")}</option>
                    <option value="noSeptic">
                      {t(
                        "rwhEligibilityPage.fields.septicProximity.options.noSeptic"
                      )}
                    </option>
                    <option value="within3">
                      {t(
                        "rwhEligibilityPage.fields.septicProximity.options.within3"
                      )}
                    </option>
                    <option value="threeToTen">
                      {t(
                        "rwhEligibilityPage.fields.septicProximity.options.threeToTen"
                      )}
                    </option>
                    <option value="greaterTen">
                      {t(
                        "rwhEligibilityPage.fields.septicProximity.options.greaterTen"
                      )}
                    </option>
                    <option value="unknown">
                      {t(
                        "rwhEligibilityPage.fields.septicProximity.options.unknown"
                      )}
                    </option>
                  </select>
                  {errors.septicProximity && (
                    <p className="error-message">
                      {errors.septicProximity.message}
                    </p>
                  )}
                </div>

                <div className="form-group">
                  <label htmlFor="sewerOnLine">
                    {t("rwhEligibilityPage.fields.sewerOnLine.label")}
                  </label>
                  <select
                    id="sewerOnLine"
                    className={`input ${
                      errors.sewerOnLine ? "input-error" : ""
                    }`}
                    {...register("sewerOnLine")}
                  >
                    <option value="">{t("common.selectOne")}</option>
                    <option value="no">
                      {t("rwhEligibilityPage.fields.sewerOnLine.options.no")}
                    </option>
                    <option value="yes">
                      {t("rwhEligibilityPage.fields.sewerOnLine.options.yes")}
                    </option>
                    <option value="notSure">
                      {t(
                        "rwhEligibilityPage.fields.sewerOnLine.options.notSure"
                      )}
                    </option>
                  </select>
                  {errors.sewerOnLine && (
                    <p className="error-message">
                      {errors.sewerOnLine.message}
                    </p>
                  )}
                </div>
              </div>

              {/* Main goal */}
              <div className="form-group">
                <label htmlFor="mainGoal">
                  {t("rwhEligibilityPage.fields.mainGoal.label")}
                </label>
                <select
                  id="mainGoal"
                  className={`input ${
                    errors.mainGoal ? "input-error" : ""
                  }`}
                  {...register("mainGoal")}
                >
                  <option value="">{t("common.selectOne")}</option>
                  <option value="storageOnly">
                    {t(
                      "rwhEligibilityPage.fields.mainGoal.options.storageOnly"
                    )}
                  </option>
                  <option value="rechargeOnly">
                    {t(
                      "rwhEligibilityPage.fields.mainGoal.options.rechargeOnly"
                    )}
                  </option>
                  <option value="both">
                    {t("rwhEligibilityPage.fields.mainGoal.options.both")}
                  </option>
                </select>
                {errors.mainGoal && (
                  <p className="error-message">{errors.mainGoal.message}</p>
                )}
              </div>

              {/* NEW – Percentage of harvestable volume to use */}
              <div className="form-group">
                <label htmlFor="harvestUsePercent">
                  {t("rwhEligibilityPage.fields.harvestUsePercent.label")}
                </label>
                <input
                  id="harvestUsePercent"
                  type="number"
                  min={0}
                  max={100}
                  placeholder={t(
                    "rwhEligibilityPage.fields.harvestUsePercent.placeholder"
                  )}
                  className={`input ${
                    errors.harvestUsePercent ? "input-error" : ""
                  }`}
                  {...register("harvestUsePercent")}
                />
                {errors.harvestUsePercent && (
                  <p className="error-message">
                    {errors.harvestUsePercent.message}
                  </p>
                )}
              </div>

              {/* Submission Error */}
              {submissionError && (
                <p className="submission-error">{submissionError}</p>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                className={`submit-button ${success ? "button-success" : ""}`}
                disabled={loading}
              >
                {loading ? (
                  t("common.saving")
                ) : success ? (
                  t("common.saved")
                ) : (
                  <>
                    <Zap className="button-icon" />{" "}
                    {t("rwhEligibilityPage.submit.cta")}
                  </>
                )}
              </button>
            </form>
          </main>
        </div>
      </div>
    </div>
  );
};

export default RwhEligibility;