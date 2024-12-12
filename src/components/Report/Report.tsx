import React, { useRef, useState, useEffect } from "react";
import {
  ArrowRight,
  Download,
  Zap,
  Sun,
  Home,
  PiggyBank,
  Layers,
  IndianRupee,
  HandCoins,
  Clock,
  FileText,
  Lightbulb,
  Wallet,
  ChartCandlestick,
  BadgeIndianRupee,
  Compass,
  Battery,
  Sunrise,
  Ruler,
  Leaf,
} from "lucide-react";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import { useNavigate } from "react-router-dom";
import "./Report.css";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";

// Policy & fact related imports
import axios from "axios";
import { solarPolicySummaries } from "../../data/solarPolicySummaries";

// Firebase imports
import { auth, db } from "../../firebase";
import { useAuthState } from "react-firebase-hooks/auth";
import {
  collection,
  query,
  orderBy,
  limit,
  getDocs,
} from "firebase/firestore";

interface TooltipProps {
  active?: boolean;
  payload?: any;
  label?: string;
}

interface SolarPolicySummary {
  region: string;
  latitude: number;
  longitude: number;
  netMeteringPolicy: string;
  fact: string;
}

const reverseGeocode = async (
  latitude: number,
  longitude: number
): Promise<{ state?: string; country?: string }> => {
  try {
    const response = await axios.get(`https://nominatim.openstreetmap.org/reverse`, {
      params: {
        format: "jsonv2",
        lat: latitude,
        lon: longitude,
      },
      headers: {
        "Accept-Language": "en",
        "User-Agent": "YourAppName/1.0",
      },
    });

    const address = response.data.address;
    const state = address?.state;
    const country = address?.country;

    return { state, country };
  } catch (error) {
    console.error("Reverse geocoding failed:", error);
    return {};
  }
};

function findClosestPolicyRegion(
  latitude: number,
  longitude: number
): SolarPolicySummary | null {
  let closestRegion: SolarPolicySummary | null = null;
  let minDistance = Infinity;

  solarPolicySummaries.forEach((policy) => {
    const dist = Math.sqrt(
      Math.pow(policy.latitude - latitude, 2) +
        Math.pow(policy.longitude - longitude, 2)
    );
    if (dist < minDistance) {
      minDistance = dist;
      closestRegion = policy;
    }
  });

  return closestRegion;
}

function findRegionByStateName(stateName: string): SolarPolicySummary | null {
  if (!stateName) return null;

  const normalizedState = stateName.toLowerCase();

  for (const policy of solarPolicySummaries) {
    const normalizedRegion = policy.region.toLowerCase();
    if (
      normalizedRegion.includes(normalizedState) ||
      normalizedState.includes(normalizedRegion)
    ) {
      return policy;
    }
  }

  return null;
}

const CustomTooltip: React.FC<TooltipProps> = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="report-tooltip">
        <p className="report-tooltip-label">{label}</p>
        {payload.map((entry: any, index: number) => (
          <p
            key={index}
            className="report-tooltip-item"
            style={{ color: entry.fill }}
          >
            {entry.name}: {entry.value} kWh
          </p>
        ))}
      </div>
    );
  }
  return null;
};

function getOrientationFromAzimuth(azimuth: number): string {
  if ((azimuth >= 315 && azimuth <= 360) || (azimuth >= 0 && azimuth < 45)) {
    return "North";
  } else if (azimuth >= 45 && azimuth < 135) {
    return "East";
  } else if (azimuth >= 135 && azimuth < 225) {
    return "South";
  } else if (azimuth >= 225 && azimuth < 315) {
    return "West";
  }
  return "Unknown";
}

interface MetricCardProps {
  title: string;
  icon: React.ReactNode;
  metrics: Array<{
    label: string;
    value: string;
  }>;
  dataDescription: string;
}

const MetricCard: React.FC<MetricCardProps> = ({ title, icon, metrics, dataDescription }) => {
  return (
    <div
      className="report-metric-card"
      data-description={dataDescription}
    >
      <div className="report-metric-card-header">
        <h3 className="report-metric-title">
          {icon}
          {title}
        </h3>
      </div>
      <div className="report-metric-content">
        {metrics.map((metric, index) => (
          <div key={index} className="report-metric-item">
            <span className="report-metric-label">{metric.label}</span>
            <span className="report-metric-value">{metric.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

interface CarbonFootprintReductionProps {
  reduction: number; // in tons
}

const CarbonFootprintReduction: React.FC<CarbonFootprintReductionProps> = ({
  reduction,
}) => {
  const maxReduction = 10; 
  const percentage = Math.min((reduction / maxReduction) * 100, 100);

  return (
    <div className="report-carbon-reduction">
      <div className="report-carbon-header">
        <span className="report-carbon-text">
          {reduction.toFixed(2)} tons CO₂/year
        </span>
        <span className="report-carbon-percentage">
          {percentage.toFixed(0)}%
        </span>
      </div>
      <div className="report-carbon-progress">
        <div
          className="report-carbon-progress-bar"
          style={{ width: `${percentage}%` }}
        ></div>
      </div>
    </div>
  );
};

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "outline";
  size?: "sm" | "md" | "lg";
}

const Button: React.FC<ButtonProps> = ({
  variant = "default",
  size = "md",
  children,
  className = "",
  ...props
}) => {
  const baseClasses = "report-button base-button";
  const variantClasses =
    variant === "outline" ? "report-button-outline" : "report-button-default";
  const sizeClasses =
    size === "sm"
      ? "report-button-sm"
      : size === "lg"
      ? "report-button-lg"
      : "report-button-md";

  return (
    <button
      className={`${baseClasses} ${variantClasses} ${sizeClasses} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {}

const Card: React.FC<CardProps> = ({ children, className = "", ...props }) => {
  return (
    <div className={`report-card ${className}`} {...props}>
      {children}
    </div>
  );
};

interface ConsumptionData {
  monthlyBill: number;
  occupants: number;
  area: number; 
  consumptionFromBill: number; 
  tariffRate: number; 
  timestamp: any;
}

interface SolarData {
  area: number; 
  irradiance: number; 
  capacity: number; 
  dailyEnergy: number; 
  tiltAngle: number; 
  sunPosition: {
    azimuth: number;
    elevation: number;
  };
  timestamp: any;
}

interface PanelType {
  name: string;
  efficiency: number; // %
  areaPer500W: number; 
  costPer500WUnit: number;
  vendor: string;
  rating: number; // out of 5
}

const Report: React.FC = () => {
  const reportRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const [user, loadingAuth, errorAuth] = useAuthState(auth);
  const userId = user ? user.uid : null;

  const [consumptionData, setConsumptionData] =
    useState<ConsumptionData | null>(null);
  const [solarData, setSolarData] = useState<SolarData | null>(null);

  const [usableRoofSpace, setUsableRoofSpace] = useState<number>(0);
  const [yearlyUsage, setYearlyUsage] = useState<number>(0);
  const [annualProductionValue, setAnnualProductionValue] = useState<number>(0);
  const [requiredSystemSize, setRequiredSystemSize] = useState<number>(0);
  const [annualSavings, setAnnualSavings] = useState<number>(0);
  const [totalSavings, setTotalSavings] = useState<number>(0);
  const [roofAreaRequired, setRoofAreaRequired] = useState<number>(0);
  const [co2Reduction, setCo2Reduction] = useState<number>(0);
  const [energyChartData, setEnergyChartData] = useState<any[]>([]);
  const [numberOfUnits500W, setNumberOfUnits500W] = useState<number>(0);

  // Cost variables
  const [totalSystemCost, setTotalSystemCost] = useState<number>(0);  // Base panel cost (no GST)
  const [gstAmount, setGstAmount] = useState<number>(0);
  const [totalCostWithGST, setTotalCostWithGST] = useState<number>(0);
  const [subsidy, setSubsidy] = useState<number>(0);
  const [costAfterSubsidy, setCostAfterSubsidy] = useState<number>(0);
  const [paybackPeriod, setPaybackPeriod] = useState<number>(0);

  const LIFETIME_YEARS = 25;
  const COVERAGE_RATIO = 0.8;
  const CO2_EMISSIONS_PER_KWH = 0.92;
  const GST_RATE = 0.12; // 12% GST

  // First Vendor (Victor Solar)
  const panelOptionsVictor: PanelType[] = [
    {
      name: "Monocrystalline",
      efficiency: 20,
      areaPer500W: 2.5,
      costPer500WUnit: 20000,
      vendor: "Victor Solar",
      rating: 4
    },
    {
      name: "Polycrystalline",
      efficiency: 16,
      areaPer500W: 3.1,
      costPer500WUnit: 17500,
      vendor: "Victor Solar",
      rating: 5
    },
    {
      name: "Thin-Film",
      efficiency: 14,
      areaPer500W: 3.8,
      costPer500WUnit: 15000,
      vendor: "Victor Solar",
      rating: 3
    },
  ];

  // Second Vendor (PR Solar) - slightly different efficiencies/costs
  const panelOptionsPR: PanelType[] = [
    {
      name: "Monocrystalline",
      efficiency: 21,
      areaPer500W: 2.4,
      costPer500WUnit: 22000,
      vendor: "PR Solar",
      rating: 5
    },
    {
      name: "Polycrystalline",
      efficiency: 17,
      areaPer500W: 3.0,
      costPer500WUnit: 19000,
      vendor: "PR Solar",
      rating: 4
    },
    {
      name: "Thin-Film",
      efficiency: 15,
      areaPer500W: 3.7,
      costPer500WUnit: 16500,
      vendor: "PR Solar",
      rating: 4
    },
  ];

  const [selectedPanel, setSelectedPanelType] = useState<PanelType | null>(
    panelOptionsVictor[0]
  );

  const [userLocation, setUserLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [closestRegion, setClosestRegion] = useState<SolarPolicySummary | null>(null);

  useEffect(() => {
    const fetchDBData = async () => {
      if (!userId) return;

      try {
        const consumptionRef = collection(db, "users", userId, "consumptionData");
        const cq = query(consumptionRef, orderBy("timestamp", "desc"), limit(1));
        const consumptionSnap = await getDocs(cq);
        if (!consumptionSnap.empty) {
          const latestConsumption = consumptionSnap.docs[0].data() as ConsumptionData;
          setConsumptionData(latestConsumption);
        }

        const calculationsRef = collection(db, "users", userId, "calculations");
        const sq = query(calculationsRef, orderBy("timestamp", "desc"), limit(1));
        const solarSnap = await getDocs(sq);
        if (!solarSnap.empty) {
          const docData = solarSnap.docs[0].data();
          if ("capacity" in docData && "dailyEnergy" in docData && "area" in docData) {
            setSolarData(docData as SolarData);
          }
        }

        const locationsRef = collection(db, "users", userId, "locations");
        const lq = query(locationsRef, orderBy("timestamp", "desc"), limit(1));
        const locationSnap = await getDocs(lq);
        if (!locationSnap.empty) {
          const latestLocation = locationSnap.docs[0].data();
          const { latitude, longitude } = latestLocation;
          if (latitude && longitude) {
            setUserLocation({ latitude, longitude });
          }
        }
      } catch (error) {
        console.error("Error fetching data:", error);
      }
    };
    fetchDBData();
  }, [userId]);

  useEffect(() => {
    if (consumptionData && solarData) {
      const monthlyUsage = consumptionData.consumptionFromBill;
      const yearlyUsageCalc = monthlyUsage * 12;
      setYearlyUsage(yearlyUsageCalc);

      const totalRoofSpace = solarData.area;
      const usableRoof = totalRoofSpace * COVERAGE_RATIO;
      setUsableRoofSpace(usableRoof);

      calculateAllMetrics(yearlyUsageCalc);
    }
  }, [consumptionData, solarData, selectedPanel]);

  useEffect(() => {
    const fetchPolicyRegion = async () => {
      if (userLocation && solarData) {
        const { state } = await reverseGeocode(userLocation.latitude, userLocation.longitude);
        let region = state ? findRegionByStateName(state) : null;
        if (!region) {
          region = findClosestPolicyRegion(userLocation.latitude, userLocation.longitude);
        }
        if (region) {
          setClosestRegion(region);
        }
      }
    };
    fetchPolicyRegion();
  }, [userLocation, solarData]);

  const calculateAllMetrics = (yearlyConsumption: number) => {
    if (!solarData || !selectedPanel || !consumptionData) return;
    const tariffRate = consumptionData.tariffRate;
    const I = solarData.irradiance;

    // Calculation Factors
    const baseFactorForMono = 0.8946;
    const efficiencyRatio = selectedPanel.efficiency / 20;
    const panelFactor = baseFactorForMono * efficiencyRatio;

    // Required system size (kW)
    const requiredSystemSizeCalc = yearlyConsumption / (I * 365 * panelFactor);
    setRequiredSystemSize(requiredSystemSizeCalc);

    // Number of 500W units needed
    const unitsNeeded = Math.ceil((requiredSystemSizeCalc * 1000) / 500);
    setNumberOfUnits500W(unitsNeeded);

    // Actual system size (kW)
    const actualSystemSize = (unitsNeeded * 500) / 1000; 
    // Annual production (kWh/year)
    const annualProduction = actualSystemSize * I * 365 * panelFactor;
    setAnnualProductionValue(annualProduction);

    // Offset consumption by production
    const offset = Math.min(annualProduction, yearlyConsumption);

    // Annual and total savings
    const annualSavingsCalc = offset * tariffRate;
    setAnnualSavings(annualSavingsCalc);
    const totalSavingsCalc = annualSavingsCalc * LIFETIME_YEARS;
    setTotalSavings(totalSavingsCalc);

    // CO2 Reduction (tons per year)
    const annualCO2Reduction = (offset * CO2_EMISSIONS_PER_KWH) / 1000;
    setCo2Reduction(annualCO2Reduction);

    // Roof area required
    const totalAreaNeeded = unitsNeeded * selectedPanel.areaPer500W;
    setRoofAreaRequired(totalAreaNeeded);

    // Base cost (no GST)
    const baseCost = unitsNeeded * selectedPanel.costPer500WUnit;
    setTotalSystemCost(baseCost);

    // GST amount
    const gst = baseCost * GST_RATE;
    setGstAmount(gst);

    // Total cost with GST
    const costWithGST = baseCost + gst;
    setTotalCostWithGST(costWithGST);

    // Subsidy calculation
    let S = requiredSystemSizeCalc;
    let computedSubsidy = 0;
    if (S <= 2) {
      computedSubsidy = S * 30000;
    } else if (S <= 3) {
      computedSubsidy = 60000 + (S - 2) * 18000;
    } else {
      computedSubsidy = 78000; // capped at 3kW
    }
    setSubsidy(computedSubsidy);

    // Cost after subsidy
    const finalCost = Math.max(costWithGST - computedSubsidy, 0);
    setCostAfterSubsidy(finalCost);

    // Payback period
    const payback = annualSavingsCalc > 0 ? finalCost / annualSavingsCalc : Infinity;
    setPaybackPeriod(payback);

    // Energy chart data
    setEnergyChartData([
      {
        name: "Annual",
        production: parseFloat(annualProduction.toFixed(2)),
        consumption: parseFloat(yearlyConsumption.toFixed(2)),
      },
    ]);
  };

  const downloadReport = () => {
    const input = reportRef.current;
    if (input) {
      html2canvas(input, { scale: 2 })
        .then((canvas: HTMLCanvasElement) => {
          const imgData = canvas.toDataURL("image/png");
          const pdf = new jsPDF("p", "px", "a4");
          const imgProps = pdf.getImageProperties(imgData);
          const pdfWidth = pdf.internal.pageSize.getWidth();
          const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
          pdf.addImage(imgData, "PNG", 0, 0, pdfWidth, pdfHeight);
          pdf.save("report.pdf");
        })
        .catch((err: Error) => {
          console.error("Error generating PDF:", err);
          alert("Failed to generate PDF.");
        });
    }
  };

  if (loadingAuth) {
    return <div>Loading...</div>;
  }

  if (errorAuth) {
    return <div>Error: {errorAuth.message}</div>;
  }

  const totalRoofSpace = solarData?.area || 0;
  const orientation = solarData?.sunPosition
    ? getOrientationFromAzimuth(solarData.sunPosition.azimuth)
    : "Unknown";

  const renderPanelCards = (panelOptions: PanelType[]) => {
    return (
      <div className="report-panel-cards-grid">
        {panelOptions.map((panel) => {
          const stars = "★".repeat(panel.rating) + "☆".repeat(5 - panel.rating);
          return (
            <div
              key={panel.name + panel.vendor}
              className={`report-recommended-panel-card ${
                selectedPanel?.name === panel.name && selectedPanel?.vendor === panel.vendor
                  ? "report-selected-panel"
                  : ""
              }`}
              onClick={() => setSelectedPanelType(panel)}
              data-rating={stars} // Add data-rating attribute
            >
              {/* Removed the panel-rating div */}
              <div className="report-recommended-panel-header">
                <h3>{panel.name}</h3>
                <span className="report-panel-cost">
                  ₹{panel.costPer500WUnit} per 500W unit
                </span>
              </div>
              <div className="report-recommended-panel-details">
                <p>Vendor: {panel.vendor}</p>
                <p>Wattage: 500W</p>
                <p>Efficiency: {panel.efficiency}%</p>
                <p>Price: ₹{panel.costPer500WUnit}</p>
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="report-container" ref={reportRef}>
      <div className="report-content">
        {/* Header */}
        <div className="report-header">
          <Zap className="report-icon" />
          <h1 className="report-title">Solar Energy Report</h1>
        </div>

        {/* Panel Selection */}
        <Card className="report-panel-recommendations-card">
          {/* Victor Solar Panels */}
          <div className="report-card-header">
            <h3 className="report-card-title">Recommended Solar Panels</h3>
          </div>
          {renderPanelCards(panelOptionsVictor)}

    
          {renderPanelCards(panelOptionsPR)}
        </Card>

        {/* Energy Production vs. Consumption Chart */}
        <Card className="report-chart-card">
          <div className="report-card-header">
            <h2 className="report-card-title">Energy Production vs. Consumption</h2>
          </div>
          <div className="report-card-content chart-container">
            <ResponsiveContainer width="100%" height={300}>
              <BarChart
                data={energyChartData}
                margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
              >
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip content={<CustomTooltip />} />
                <Bar
                  dataKey="production"
                  fill="#3B82F6"
                  name="Production"
                  animationDuration={1500}
                />
                <Bar
                  dataKey="consumption"
                  fill="#34D399"
                  name="Consumption"
                  animationDuration={1500}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Metrics Grid */}
        <div className="report-metrics-grid">
          {/* Roof Area */}
          <MetricCard
            title="Roof Area"
            icon={<Home className="report-metric-icon report-blue-icon" />}
            metrics={[
              {
                label: "Total Roof Space",
                value: `${totalRoofSpace.toFixed(2)} m²`,
              },
              {
                label: "Usable Roof Space",
                value: `${usableRoofSpace.toFixed(2)} m²`,
              },
            ]}
            dataDescription="The total and usable roof space available for installing solar panels"
          />

          {/* Consumption */}
          <MetricCard
            title="Consumption"
            icon={<Battery className="report-metric-icon report-blue-icon" />}
            metrics={[
              {
                label: "Monthly Usage",
                value: `${
                  consumptionData ? consumptionData.consumptionFromBill.toFixed(2) : 0
                } kWh`,
              },
              {
                label: "Yearly Usage",
                value: `${yearlyUsage.toFixed(2)} kWh`,
              },
            ]}
            dataDescription="Your average electricity consumption, monthly and yearly, based on your bills"
          />

          {/* System Capacity */}
          <MetricCard
            title="System Capacity"
            icon={<Zap className="report-metric-icon report-blue-icon" />}
            metrics={[
              {
                label: "Required System Size",
                value: `${requiredSystemSize.toFixed(2)} kW`,
              },
            ]}
            dataDescription="The size of the solar system needed to meet your energy demands"
          />

          {/* Estimated Energy Output */}
          <MetricCard
            title="Estimated Energy Output"
            icon={<Sun className="report-metric-icon report-blue-icon" />}
            metrics={[
              {
                label: "Annual Production",
                value: `${annualProductionValue.toFixed(2)} kWh`,
              },
            ]}
            dataDescription="How much solar energy your system can generate in one year"
          />

          {/* Irradiance */}
          <MetricCard
            title="Irradiance"
            icon={<Sunrise className="report-metric-icon report-blue-icon" />}
            metrics={[
              {
                label: "Average Daily",
                value: `${solarData?.irradiance?.toFixed(2) || 0} kWh/m²/day`,
              },
              {
                label: "Average Yearly",
                value: `${(
                  (solarData?.irradiance || 0) * 365
                ).toFixed(2)} kWh/m²`,
              },
            ]}
            dataDescription="The amount of solar energy available at your location, daily and yearly"
          />

          {/* Roof Area Required */}
          <MetricCard
            title="Roof Area Required"
            icon={<Ruler className="report-metric-icon report-blue-icon" />}
            metrics={[
              {
                label: "Area Needed",
                value: `${roofAreaRequired.toFixed(2)} m²`,
              },
            ]}
            dataDescription="How much roof space is needed to install the chosen solar system"
          />

          {/* Tilt and Orientation */}
          <MetricCard
            title="Tilt and Orientation"
            icon={<Compass className="report-metric-icon report-blue-icon" />}
            metrics={[
              {
                label: "Optimal Tilt",
                value: `${solarData?.tiltAngle?.toFixed(2) || 0}°`,
              },
              { label: "Optimal Orientation", value: orientation },
            ]}
            dataDescription="The best angle and direction to mount your panels for maximum sunlight"
          />

          {/* Number of Panels */}
          <MetricCard
            title="Number of Panels"
            icon={<Layers className="report-metric-icon report-blue-icon" />}
            metrics={[
              {
                label: "500W Units Required",
                value: `${numberOfUnits500W}`,
              },
            ]}
            dataDescription="How many 500W solar panel units are needed for your system"
          />

          {/* Base Cost (no GST) */}
          <MetricCard
            title="Base Cost"
            icon={<ChartCandlestick className="report-metric-icon report-green-icon" />}
            metrics={[
              { label: "Panel Cost (No GST)", value: `₹${totalSystemCost.toFixed(2)}` },
            ]}
            dataDescription="The total cost of the panels before GST is applied"
          />

          {/* GST */}
          <MetricCard
            title="GST"
            icon={<BadgeIndianRupee className="report-metric-icon report-green-icon" />}
            metrics={[
              { label: "GST Amount (12%)", value: `₹${gstAmount.toFixed(2)}` },
            ]}
            dataDescription="Goods and Services Tax applied on the solar panels"
          />

          {/* Total System Cost (with GST) */}
          <MetricCard
            title="Total System Cost"
            icon={<IndianRupee className="report-metric-icon report-green-icon" />}
            metrics={[
              { label: "Cost (with GST)", value: `₹${totalCostWithGST.toFixed(2)}` },
            ]}
            dataDescription="The total cost of the system including GST, before subsidy"
          />

          {/* Subsidy */}
          <MetricCard
            title="Subsidy"
            icon={<HandCoins className="report-metric-icon report-green-icon" />}
            metrics={[
              { label: "Eligible Subsidy", value: `₹${subsidy.toFixed(2)}` },
            ]}
            dataDescription="The government incentive that reduces your upfront solar installation cost"
          />

          {/* Cost After Subsidy */}
          <MetricCard
            title="Cost After Subsidy"
            icon={<Wallet className="report-metric-icon report-green-icon" />}
            metrics={[
              {
                label: "Cost After Subsidy",
                value: `₹${costAfterSubsidy.toFixed(2)}`,
              },
            ]}
            dataDescription="Your total system cost after applying the available subsidy"
          />

          {/* Payback Period */}
          <MetricCard
            title="Payback Period"
            icon={<Clock className="report-metric-icon report-green-icon" />}
            metrics={[
              {
                label: "Payback (years)",
                value: isFinite(paybackPeriod)
                  ? `${paybackPeriod.toFixed(2)} years`
                  : "N/A",
              },
            ]}
            dataDescription="How long it takes for your solar savings to cover the cost of the system"
          />

          {/* Savings */}
          <MetricCard
            title="Savings"
            icon={<PiggyBank className="report-metric-icon report-green-icon" />}
            metrics={[
              { label: "Annual Savings", value: `₹${annualSavings.toFixed(2)}` },
              {
                label: `${LIFETIME_YEARS}-Year Savings`,
                value: `₹${totalSavings.toFixed(2)}`,
              },
            ]}
            dataDescription="How much money you can save each year and over 25 years by using solar energy"
          />
        </div>

        {/* Policy and Fact Cards */}
        {closestRegion && (
          <Card className="report-card">
            <div className="report-metric-card-header">
              <h3 className="report-metric-title">
                <FileText className="report-metric-icon report-blue-icon" />
                Net Metering Policy - {closestRegion.region}
              </h3>
            </div>
            <div className="report-metric-content">
              <div className="report-metric-item" style={{ justifyContent: "flex-start" }}>
                <span
                  className="report-metric-value"
                  style={{ maxWidth: "100%", textAlign: "left" }}
                >
                  {closestRegion.netMeteringPolicy}
                </span>
              </div>
            </div>
          </Card>
        )}

        {closestRegion && (
          <Card className="report-card">
            <div className="report-metric-card-header">
              <h3 className="report-metric-title">
                <Lightbulb className="report-metric-icon report-blue-icon" />
                Interesting Fact - {closestRegion.region}
              </h3>
            </div>
            <div className="report-metric-content">
              <div
                className="report-metric-item"
                style={{ flexDirection: "column", alignItems: "flex-start" }}
              >
                <span
                  className="report-metric-value"
                  style={{ maxWidth: "100%", textAlign: "left" }}
                >
                  {closestRegion.fact}
                </span>
              </div>
            </div>
          </Card>
        )}

        {/* Carbon Footprint Reduction */}
        <Card className="report-carbon-card">
          <div className="report-carbon-card-header">
            <Leaf className="report-carbon-icon report-carbon-green-icon" />
            <h3 className="report-carbon-card-title">Carbon Footprint Reduction</h3>
          </div>
          <div className="report-carbon-card-content">
            <CarbonFootprintReduction reduction={co2Reduction} />
          </div>
        </Card>

        {/* Action Buttons */}
        <div className="report-action-buttons">
          <Button
            className="report-explore-button"
            size="lg"
            onClick={() => navigate("/vendor")}
          >
            Explore Vendors
            <ArrowRight className="report-button-icon" />
          </Button>
          <Button
            variant="outline"
            size="lg"
            className="report-download-button"
            onClick={downloadReport}
          >
            Download Report
            <Download className="report-button-icon" />
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Report;
