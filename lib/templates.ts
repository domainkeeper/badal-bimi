/**
 * Starter 24-hour traffic curves (hours 0 to 23, values in req/s per hour).
 * Picking a template only fills the traffic curve.
 */
export interface TrafficTemplate {
  id: string;
  name: string;
  description: string;
  traffic: number[];
}

export const trafficTemplates: readonly TrafficTemplate[] = [
  {
    id: "college-erp",
    name: "College ERP",
    description: "Quiet night, class-hours peak, evening dip.",
    traffic: [5, 5, 5, 5, 5, 8, 15, 40, 120, 260, 300, 280, 200, 240, 280, 220, 160, 90, 60, 50, 40, 25, 12, 8],
  },
  {
    id: "food-delivery",
    name: "Food delivery",
    description: "Lunch and dinner order spikes.",
    traffic: [30, 15, 8, 5, 5, 10, 25, 60, 90, 110, 180, 350, 450, 380, 200, 130, 150, 220, 400, 520, 480, 300, 150, 70],
  },
];
