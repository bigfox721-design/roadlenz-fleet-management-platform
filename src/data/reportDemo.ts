/**
 * Frontend-only reporting fixtures. These records are synthetic and intentionally
 * isolated from fleet telemetry, camera, fuel, safety and billing stores.
 */
export interface DemoReportVehicle {
  plate: string;
  company: string;
  type: string;
}

export interface DemoReportRecord {
  reportId: string;
  plate: string;
  date: string;
  fields: Record<string, string>;
}

export const DEMO_REPORT_VEHICLES: DemoReportVehicle[] = [
  { plate: "TN09DC4016", company: "PRM Travels", type: "Container Truck" },
  { plate: "TN10AB1234", company: "BigFox", type: "Cargo Van" },
  { plate: "TN22CD5678", company: "PRM", type: "Tipper Truck" },
  { plate: "TN11EF7890", company: "RoadLenz HQ", type: "Mini Truck" },
  { plate: "TN18GH2345", company: "PRM Travels", type: "School Bus" },
];

const dates = ["2026-11-23", "2026-11-22", "2026-11-21", "2026-11-20", "2026-11-19"];
const depots = ["Guindy Depot", "Tambaram Hub", "Anna Nagar Yard", "Velachery Depot", "Perungalathur Hub"];
const places = ["T. Nagar", "Tambaram", "OMR", "Velachery", "Anna Nagar"];
const destinations = ["Perungalathur", "Guindy", "Sholinganallur", "Chromepet", "Madhavaram"];
const channels = ["Front CH1", "Rear CH2", "Driver CH3", "Cargo CH4", "Front CH1"];

const make = (reportId: string, fields: (i: number) => Record<string, string>): DemoReportRecord[] =>
  DEMO_REPORT_VEHICLES.map((vehicle, i) => ({ reportId, plate: vehicle.plate, date: dates[i], fields: fields(i) }));

export const DEMO_REPORT_RECORDS: DemoReportRecord[] = [
  ...make("trip-summary", i => ({ "Trip Date": dates[i], "Start Location": places[i], Destination: destinations[i], Distance: `${68 + i * 13.4} km`, Duration: `${1 + Math.floor(i / 2)} h ${24 + i * 7} min`, "Start Time": `${String(6 + i).padStart(2, "0")}:15`, "End Time": `${String(8 + i).padStart(2, "0")}:02` })),
  ...make("gps-distance", i => ({ "Reporting Period": dates[i], "Total Kilometres": `${142 + i * 26.7} km`, "GPS Fixes": `${820 + i * 47}`, "Average Speed": `${36 + i * 3} km/h` })),
  ...make("ignition-idle", i => ({ "Idle Duration": `${22 + i * 9} min`, Location: places[i], Ignition: "ON", "Fuel Estimate": `${1.4 + i * 0.2} L` })),
  ...make("stop-report", i => ({ "Stop Location": places[i], Arrival: `${String(9 + i).padStart(2, "0")}:12`, Departure: `${String(9 + i).padStart(2, "0")}:47`, Duration: `${35 + i * 8} min`, "Stop Type": i % 2 ? "Delivery" : "Traffic" })),
  ...make("daily-activity", i => ({ Trips: `${4 + (i % 3)}`, Distance: `${186 + i * 21} km`, "Driving Time": `${6 + (i % 3)} h ${18 + i * 4} min`, "Idle Time": `${28 + i * 6} min` })),
  ...make("gps-gaps", i => ({ "Gap Start": `${dates[i]} ${String(10 + i).padStart(2, "0")}:14`, "Gap End": `${dates[i]} ${String(10 + i).padStart(2, "0")}:27`, "Gap Duration": `${13 + i * 3} min`, Location: places[i], "Last Fix": "4G / GPS" })),
  ...make("online-sessions", i => ({ "Session Start": `${dates[i]} 06:00`, "Session End": `${dates[i]} 18:00`, "Online Duration": `${10 + (i % 2)} h ${18 + i * 5} min`, "Offline Events": `${i % 3}`, "Last Session": i % 2 ? "Online" : "Offline" })),
  ...make("online-rate", i => ({ "Online Minutes": `${620 + i * 21}`, "Duty Minutes": "720", "Online Rate": `${86 + i * 2}%`, "Current State": i % 2 ? "Online" : "Driving" })),
  ...make("duty-compliance", i => ({ "Duty Window": "06:00–18:00", "Online During Duty": `${87 + i * 2}%`, "Compliant": i < 4 ? "Yes" : "Review", "Offline Minutes": `${38 + i * 7} min` })),
  ...make("geofence", i => ({ Geofence: depots[i], Event: i % 2 ? "Exit" : "Entry", "Event Time": `${dates[i]} ${String(7 + i).padStart(2, "0")}:42`, Location: places[i], Duration: `${18 + i * 4} min` })),
  ...make("overspeed", i => ({ Location: places[i], Speed: `${84 + i * 4} km/h`, "Speed Limit": "80 km/h", "Event Time": `${dates[i]} 14:26`, Severity: i > 2 ? "High" : "Medium" })),
  ...make("harsh-braking", i => ({ "Event Location": places[i], "Event Time": `${dates[i]} 11:08`, Deceleration: `${3.2 + i * 0.3} m/s²`, Severity: i > 2 ? "High" : "Medium" })),
  ...make("gps-alarm", i => ({ Alarm: ["Overspeed", "Geofence Exit", "Ignition Alert", "GPS Signal Lost", "Harsh Braking"][i], Location: places[i], Priority: i > 2 ? "High" : "Medium", "Event Time": `${dates[i]} 10:35` })),
  ...make("media-files", i => ({ "Camera Channel": channels[i], "File Name": `${DEMO_REPORT_VEHICLES[i].plate}_${dates[i]}_CH${i + 1}.mp4`, Duration: `${8 + i * 2} min`, "File Size": `${184 + i * 31} MB`, "Media State": "Demo indexed" })),
  ...make("camera-status", i => ({ "Camera Channel": channels[i], Status: i === 3 ? "Inspection Required" : "Operational", Resolution: i % 2 ? "1080p" : "720p", "Last Check": `${dates[i]} 08:10` })),
  ...make("camera-inspection", i => ({ "Camera Channel": channels[i], "Inspection Date": dates[i], Result: i === 3 ? "Needs attention" : "Passed", Technician: ["R. Kumar", "S. Arun", "M. Selvam", "P. Raja", "K. Murugan"][i], Notes: i === 3 ? "Lens alignment check" : "Image and storage verified" })),
  ...make("safety-history", i => ({ Event: ["Harsh Braking", "Overspeed", "Lane Departure", "Harsh Acceleration", "Seatbelt Alert"][i], Location: places[i], Risk: i > 2 ? "High" : "Moderate", "Event Time": `${dates[i]} 12:04` })),
  ...make("risk-portrait", i => ({ "Safety Score": `${91 - i * 6}/100`, "Risk Band": ["Low", "Low", "Moderate", "High", "Moderate"][i], "Events (30d)": `${1 + i}`, "Top Indicator": ["Consistent speed", "Safe stops", "Overspeed", "Braking", "Idle time"][i] })),
  ...make("tpms", i => ({ "Front Left": `${33 + i} PSI`, "Front Right": `${34 + i} PSI`, "Rear Axle": `${35 + i} PSI`, Status: i === 4 ? "Check pressure" : "Normal", "Reading Time": `${dates[i]} 09:15` })),
  ...make("blind-spot", i => ({ Alert: i % 2 ? "Object detected" : "Clear", Side: i % 2 ? "Left" : "Right", Location: places[i], "Alert Time": `${dates[i]} 16:22`, Status: i > 2 ? "Reviewed" : "Clear" })),
  ...make("fuel-ledger", i => ({ "Refuel Date": dates[i], Quantity: `${48 + i * 6} L`, Expense: `₹${4_320 + i * 540}`, Station: ["IndianOil Guindy", "HP Tambaram", "Shell OMR", "Bharat Petroleum", "IndianOil Perungalathur"][i], "Odometer (km)": `${72_450 + i * 1_360}` })),
  ...make("school-summary", i => ({ Route: `SR-${String(i + 1).padStart(2, "0")} · North Chennai`, "Scheduled Stops": "12", "Completed Stops": `${12 - (i % 2)}`, "On-time Rate": `${94 - i * 2}%`, "Route Date": dates[i] })),
  ...make("attendance", i => ({ "Students Boarded": `${28 + i}`, "Students Alighted": `${27 + i}`, "Missed Scans": `${i % 3}`, "Route Date": dates[i], Status: i === 2 ? "Review" : "Complete" })),
  ...make("school-exceptions", i => ({ Exception: i % 2 ? "Late at stop" : "Route deviation", Stop: places[i], "Delay / Deviation": `${4 + i * 3} min`, "Event Time": `${dates[i]} 07:38`, Status: i > 2 ? "Review" : "Resolved" })),
  ...make("vehicle-inventory", i => ({ "Vehicle Type": DEMO_REPORT_VEHICLES[i].type, Company: DEMO_REPORT_VEHICLES[i].company, "Device Serial": `RL-MDVR-${2401 + i}`, "Camera Channels": `${2 + (i % 3)}`, "Registration Status": "Active" })),
  ...make("device-inspection", i => ({ Device: `RL-MDVR-${2401 + i}`, "Inspection Date": dates[i], Inspector: "Fleet Service Team", Result: i === 4 ? "Follow-up" : "Passed", Notes: i === 4 ? "Check backup battery" : "Device and GPS fix verified" })),
  ...make("device-monitoring", i => ({ Day: dates[i], "Heartbeat Rate": `${96 - i}%`, "GPS Fixes": `${780 + i * 23}`, "Network State": i === 4 ? "Intermittent" : "Stable", "Device State": "Demo monitored" })),
  ...make("maintenance-register", i => ({ Task: ["Oil and filter service", "Brake inspection", "Tyre rotation", "Camera lens cleaning", "Scheduled service"][i], "Due Date": `2026-12-${String(2 + i * 3).padStart(2, "0")}`, Odometer: `${73_200 + i * 1_250} km`, Status: i === 1 ? "Due soon" : "Scheduled", Workshop: depots[i] })),
  ...make("user-action-log", i => ({ User: ["Arun Kumar", "Fleet Manager", "S. Arun", "R. Kumar", "Operations Desk"][i], Action: ["Viewed trip report", "Exported fleet summary", "Updated vehicle group", "Reviewed safety alert", "Changed report filter"][i], "Action Time": `${dates[i]} 15:12`, Result: "Demo recorded" })),
  ...make("subscription-revenue", i => ({ Plan: ["Fleet Basic", "Fleet Pro", "School Fleet", "Fleet Pro", "Fleet Basic"][i], "Billing Month": "Nov 2026", Vehicles: `${8 + i * 3}`, Revenue: `₹${12_000 + i * 4_500}`, Status: "Sample ledger" })),
  ...make("subscription-register", i => ({ Plan: ["Fleet Basic", "Fleet Pro", "School Fleet", "Fleet Pro", "Fleet Basic"][i], "Start Date": `2026-01-${String(5 + i * 4).padStart(2, "0")}`, "Renewal Date": `2027-01-${String(5 + i * 4).padStart(2, "0")}`, Vehicles: `${8 + i * 3}`, Status: i === 4 ? "Renewal due" : "Active" })),
  ...make("route-deviation", i => ({ Route: `R-${String(210 + i)}`, Location: places[i], "Deviation Distance": `${0.8 + i * 0.4} km`, "Event Time": `${dates[i]} 10:24`, Status: i === 3 ? "Review" : "Recorded" })),
  ...make("driver-shift-summary", i => ({ Driver: ["R. Kumar", "S. Arun", "M. Selvam", "P. Raja", "K. Murugan"][i], "Shift Start": "06:00", "Shift End": "18:00", "Driving Time": `${6 + i} h ${18 + i * 3} min`, Distance: `${148 + i * 19} km` })),
  ...make("recording-availability", i => ({ "Camera Channel": channels[i], "Available Clips": `${18 + i * 4}`, "Storage Used": `${42 + i * 7}%`, "Last Recording": `${dates[i]} 17:42`, Status: i === 4 ? "Delayed sync" : "Available" })),
  ...make("driver-behaviour", i => ({ Driver: ["R. Kumar", "S. Arun", "M. Selvam", "P. Raja", "K. Murugan"][i], "Safety Score": `${94 - i * 5}/100`, "Risk Band": ["Low", "Low", "Moderate", "High", "Moderate"][i], "Events Reviewed": `${3 + i}`, Coaching: i === 3 ? "Follow-up" : "Not required" })),
  ...make("maintenance-due", i => ({ Task: ["Oil service", "Brake inspection", "Tyre rotation", "Camera check", "Scheduled service"][i], "Due Date": `2026-12-${String(4 + i * 4).padStart(2, "0")}`, "Due In": `${9 + i * 5} days`, Workshop: depots[i], Status: i === 1 ? "Due soon" : "Upcoming" })),
  ...make("fleet-utilisation", i => ({ "Assigned Hours": `${8 + i} h`, "Active Hours": `${6 + i} h ${15 + i * 4} min`, "Utilisation Rate": `${73 + i * 4}%`, Distance: `${134 + i * 23} km`, Status: i === 4 ? "Under review" : "Normal" })),
  ...make("legacy-mileage", i => ({ "Odometer (km)": `${72_450 + i * 1_360}`, "Distance Today": `${132 + i * 19} km`, "Last GPS Time": `${dates[i]} 17:40` })),
  ...make("legacy-trip", i => ({ "Trip Date": dates[i], "Start Location": places[i], Destination: destinations[i], Distance: `${61 + i * 11} km`, Duration: `${1 + i % 2} h ${28 + i * 5} min` })),
  ...make("legacy-alarm", i => ({ Alarm: ["Overspeed", "Geofence Exit", "Harsh Braking", "Ignition Alert", "GPS Signal Lost"][i], Location: places[i], Priority: i > 2 ? "High" : "Medium", "Event Time": `${dates[i]} 10:21` })),
  ...make("legacy-utilisation", i => ({ "Driving Time": `${6 + i % 3} h ${12 + i * 6} min`, "Parked Time": `${2 + i % 2} h ${15 + i * 5} min`, "Offline Time": `${i * 8} min`, Utilisation: `${72 + i * 4}%` })),
];

/** Deterministic, frontend-only fallback rows for the 58-report demo catalogue. */
export function createDemoReportRecords(reportId: string, category: string): DemoReportRecord[] {
  const dates = ["2026-11-23", "2026-11-22", "2026-11-21", "2026-11-20", "2026-11-19"];
  const locations = ["T. Nagar", "Tambaram", "OMR", "Velachery", "Anna Nagar"];
  const drivers = ["R. Kumar", "S. Arun", "M. Selvam", "P. Raja", "K. Murugan"];
  const fieldsFor = (i: number): Record<string, string> => {
    const common = { Report: reportId, Location: locations[i], "Sample Date": dates[i] };
    switch (category) {
      case "gps": return { ...common, "Trip Count": `${3 + i}`, Distance: `${68 + i * 13} km`, Duration: `${5 + i} h ${18 + i * 4} min`, "Start Time": `${String(6 + i).padStart(2, "0")}:15`, Destination: ["Perungalathur", "Guindy", "Sholinganallur", "Chromepet", "Madhavaram"][i] };
      case "driving": return { ...common, Driver: drivers[i], Event: ["Overspeed", "Harsh braking", "Acceleration", "Cornering", "Safe driving"][i], Speed: `${68 + i * 7} km/h`, Severity: i > 2 ? "High" : "Moderate", "Safety Score": `${94 - i * 5}/100` };
      case "alarms": return { ...common, Alarm: ["Overspeed", "Ignition", "Geofence", "Device fault", "Emergency SOS"][i], Priority: i > 2 ? "High" : "Medium", "Event Time": `${dates[i]} ${String(9 + i).padStart(2, "0")}:26`, Status: i % 2 ? "Reviewed" : "Open" };
      case "video": return { ...common, Channel: ["Front CH1", "Rear CH2", "Driver CH3", "Cargo CH4", "Front CH1"][i], "Event Type": ["Lane departure", "Harsh braking", "Distraction", "Overspeed", "Manual clip"][i], "Clip Duration": `${18 + i * 7} sec`, Availability: i === 3 ? "Review" : "Available" };
      case "ai": return { ...common, Driver: drivers[i], "ADAS Event": ["Forward collision", "Lane departure", "Distraction", "Fatigue", "Unsafe distance"][i], Risk: i > 2 ? "High" : "Moderate", Score: `${88 - i * 6}/100`, "Event Time": `${dates[i]} 12:04` };
      case "fuel": return { ...common, "Fuel Quantity": `${42 + i * 7} L`, Expense: `₹${3_780 + i * 630}`, Station: ["IndianOil Guindy", "HP Tambaram", "Shell OMR", "Bharat Petroleum", "IndianOil Perungalathur"][i], "Odometer (km)": `${72_450 + i * 1_360}`, "Fuel Economy": `${5.8 + i * 0.2} km/L` };
      case "passenger": return { ...common, Route: `R-${210 + i}`, Boarded: `${18 + i * 3}`, Alighted: `${16 + i * 2}`, "Passenger Count": `${22 + i * 2}`, "Event Time": `${dates[i]} 08:12` };
      case "school": return { ...common, Route: `SR-${String(i + 1).padStart(2, "0")}`, Driver: drivers[i], "Students Boarded": `${26 + i}`, "Stops Completed": `${11 + (i % 2)}`, Exceptions: `${i % 3}`, Status: i === 2 ? "Review" : "Complete" };
      default: return { ...common, Device: `RL-MDVR-${2401 + i}`, Task: ["Inspection", "Oil service", "Brake check", "Tyre rotation", "Device health"][i], "Due Date": `2026-12-${String(4 + i * 4).padStart(2, "0")}`, Status: i === 1 ? "Due soon" : "Scheduled", Notes: i === 3 ? "Follow-up required" : "Sample record" };
    }
  };
  return DEMO_REPORT_VEHICLES.map((vehicle, i) => ({ reportId, plate: vehicle.plate, date: dates[i], fields: fieldsFor(i) }));
}
