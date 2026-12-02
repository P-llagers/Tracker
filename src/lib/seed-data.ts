/**
 * Starting data copied from the team's Google Sheet ("Thesis Component & Expense Tracker").
 * Imported once during first-time setup if the "import" box is ticked.
 * Prices are in centavos.
 */

export const SEED_SETTINGS = {
  shortName: "AGOS",
  projectTitle: "AGOS — Autonomous Geolocation for Open-Sea Survival",
  teamName: "Team Pillagers",
};

/** Setup form rows, in order. The first row becomes the admin. */
export const SEED_MEMBERS = [
  { name: "Cliff", contribution: 199633 },
  { name: "Tweetie", contribution: 199633 },
  { name: "Benideck", contribution: 199633 },
];

type SeedItem = {
  name: string;
  category: string;
  supplier: string;
  quantity: number;
  unitPrice: number;
  status: "to_order" | "delivered" | "bought_in_store";
  tested: boolean;
  notes: string;
};

export const SEED_ITEMS: SeedItem[] = [
  { name: "ESP32", category: "Core electronics", supplier: "Shopee", quantity: 2, unitPrice: 29900, status: "delivered", tested: true, notes: "Main processor on every node" },
  { name: "NEO-M8N GPS", category: "Core electronics", supplier: "MakerLab", quantity: 3, unitPrice: 69900, status: "delivered", tested: true, notes: "Survivor position" },
  { name: "MPU-6050", category: "Core electronics", supplier: "Shopee", quantity: 3, unitPrice: 16900, status: "delivered", tested: true, notes: "Motion and orientation (danger detection)" },
  { name: "TP4056 (Type C) (5pcs/set)", category: "Power", supplier: "Shopee", quantity: 1, unitPrice: 9700, status: "delivered", tested: true, notes: "Charges the LiPo from USB or solar" },
  { name: "Solar Panel (5V)", category: "Power", supplier: "Shopee", quantity: 3, unitPrice: 21000, status: "delivered", tested: false, notes: "Converts sunlight into charging current." },
  // The sheet showed 4 × ₱233.00 but a ₱466.00 total; the total is kept so the books still match.
  { name: "LiPo", category: "Power", supplier: "Shopee", quantity: 4, unitPrice: 11650, status: "delivered", tested: false, notes: "Energy storage. (Imported from sheet: listed ₱233 each but ₱466 total for 4 — please verify the unit price.)" },
  { name: "LoRa (433MHz)", category: "Core electronics", supplier: "Shopee", quantity: 3, unitPrice: 42500, status: "delivered", tested: true, notes: "Need pani studyhan" },
  { name: "Immersion Probes", category: "Component", supplier: "", quantity: 6, unitPrice: 0, status: "to_order", tested: false, notes: "DIY: two metal contacts that salt water bridges." },
  { name: "MT3608 boost module", category: "Power", supplier: "", quantity: 4, unitPrice: 0, status: "to_order", tested: false, notes: "Raises the battery's 3.0–4.2V up to a steady 5V." },
  { name: "Schottky diode (1N5819)", category: "Power", supplier: "Shopee", quantity: 4, unitPrice: 1800, status: "delivered", tested: false, notes: "Lets current flow only from the panel toward the charger." },
  { name: "MAX17048 fuel gauge breakout", category: "Core electronics", supplier: "", quantity: 4, unitPrice: 0, status: "to_order", tested: false, notes: "Battery state of charge and lifespan logging" },
  { name: "Capacitor 100–470 µF (TP4056 input)", category: "Power", supplier: "Loud & Clear", quantity: 4, unitPrice: 400, status: "bought_in_store", tested: false, notes: "Smooths solar input" },
  { name: "Electrolytic capacitor 470 µF (10–16 V)", category: "Radio", supplier: "Loud & Clear", quantity: 4, unitPrice: 400, status: "bought_in_store", tested: false, notes: "Supports LoRa transmit current spikes" },
  { name: "Ceramic capacitor 100 nF", category: "Radio", supplier: "Shopee", quantity: 4, unitPrice: 2000, status: "delivered", tested: false, notes: "Filters noise at the LoRa supply pins" },
  { name: "Push button, waterproof", category: "Inputs and outputs", supplier: "", quantity: 3, unitPrice: 0, status: "to_order", tested: false, notes: "Manual SOS (survivor nodes)" },
  { name: "433 MHz antenna", category: "Radio", supplier: "Shopee", quantity: 3, unitPrice: 4500, status: "delivered", tested: false, notes: "Required for range; never transmit without it" },
  { name: "LED, high brightness", category: "Inputs and outputs", supplier: "", quantity: 4, unitPrice: 0, status: "to_order", tested: false, notes: "Visual status" },
  { name: "Life Jacket", category: "Enclosure and wearable", supplier: "", quantity: 1, unitPrice: 0, status: "to_order", tested: false, notes: "" },
];
