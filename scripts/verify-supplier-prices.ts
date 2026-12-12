import assert from "node:assert/strict";
import { planBestSealedCatalogSync, planCatalogSync } from "../src/lib/supplier-prices/catalog-sync";
import { groupSupplierOffers, runnerUpSavings } from "../src/lib/supplier-prices/compare";
import { buildDraftProduct } from "../src/lib/supplier-prices/draft-product";
import { parseWhatsAppPriceList } from "../src/lib/supplier-prices/parse-whatsapp";
import { ramSalePriceUsd } from "../src/lib/supplier-prices/pricing";
import type { ParsedSupplierItem, SupplierOffer } from "../src/lib/supplier-prices/types";

let failed = 0;

function check(name: string, fn: () => void) {
  try {
    fn();
    console.log(`ok  ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`FAIL ${name}`);
    console.error(error);
  }
}

function expectClose(actual: number, expected: number) {
  assert.equal(actual, expected);
}

const SAMPLE = `
*Gm imports - lista ARG*
📅 12/12
Precios en USD

🍎 *APPLE / IPHONE*

iPhone 16 Pro Max 256GB Negro $1.450
iPhone 16 Pro 128GB CPO USD 980
iPhone 15 128gb nuevo u$s 780
16 Pro Max 256GB $1400

*SAMSUNG*
S24 Ultra 12/256 $1100
A55 8/256 activado $250

*XIAOMI / MOTOROLA*
Redmi Note 13 8/256 $210
Moto G84 256GB open box 180 usd

*CONSOLAS / GAMING*
PS5 Slim 1TB $520
PS5 usado $350

*PERFUMES*
Sauvage Elixir Tester $55

*ACCESORIOS*
AirPods Pro 2 $210
AirPods Pro replica $25
`;

check("formula redondea al múltiplo de 5 más cercano", () => {
  expectClose(ramSalePriceUsd(100), Math.round((100 / 0.87 + 30) / 5) * 5);
  expectClose(ramSalePriceUsd(87), 130);
  expectClose(ramSalePriceUsd(850), 1005);
  expectClose(ramSalePriceUsd(1450), 1695);
  expectClose(ramSalePriceUsd(520), 630);
  expectClose(ramSalePriceUsd(0), 0);
  expectClose(ramSalePriceUsd(-10), 0);
  const hand = Math.round((850 / 0.87 + 30) / 5) * 5;
  expectClose(hand, 1005);
});

check("separa sellado, cpo, open box, activado, usado, tester y réplica", () => {
  const items = parseWhatsAppPriceList(SAMPLE);
  const by = (predicate: (item: ParsedSupplierItem) => boolean) =>
    items.find(predicate);

  const max = by((item) => /16 pro max/i.test(item.model) && item.color === "Negro");
  assert.ok(max);
  assert.equal(max.condition, "sellado");
  assert.equal(max.costUsd, 1450);
  assert.equal(max.storage, "256GB");
  assert.equal(max.ramSalePriceUsd, ramSalePriceUsd(1450));
  assert.equal(max.category, "iPhone");

  const cpo = by((item) => /16 pro/i.test(item.model) && !/max/i.test(item.model));
  assert.ok(cpo);
  assert.equal(cpo.condition, "cpo");
  assert.equal(cpo.costUsd, 980);
  assert.equal(cpo.storage, "128GB");
  assert.notEqual(cpo.normalizedKey, max.normalizedKey);

  const sellado15 = by((item) => /iphone 15/i.test(item.model));
  assert.ok(sellado15);
  assert.equal(sellado15.condition, "sellado");
  assert.equal(sellado15.costUsd, 780);

  const short = by(
    (item) => /16 pro max/i.test(item.model) && item.costUsd === 1400,
  );
  assert.ok(short);
  assert.equal(short.condition, "sellado");
  assert.match(short.model, /^iPhone /);

  const ultra = by((item) => /s24 ultra/i.test(item.model));
  assert.ok(ultra);
  assert.equal(ultra.condition, "sellado");
  assert.equal(ultra.storage, "256GB");
  assert.equal(ultra.ram, "12GB");
  assert.equal(ultra.category, "Samsung");
  assert.equal(ultra.costUsd, 1100);

  const a55 = by((item) => /a55/i.test(item.model));
  assert.ok(a55);
  assert.equal(a55.condition, "activado");
  assert.equal(a55.ram, "8GB");
  assert.equal(a55.category, "Samsung");

  const redmi = by((item) => /redmi/i.test(item.model));
  assert.ok(redmi);
  assert.equal(redmi.category, "Xiaomi");
  assert.equal(redmi.condition, "sellado");
  assert.equal(redmi.costUsd, 210);

  const moto = by((item) => /moto g84/i.test(item.model));
  assert.ok(moto);
  assert.equal(moto.condition, "open_box");
  assert.equal(moto.category, "Motorola");
  assert.equal(moto.costUsd, 180);

  const ps5 = by((item) => /ps5 slim/i.test(item.model));
  assert.ok(ps5);
  assert.equal(ps5.condition, "sellado");
  assert.equal(ps5.storage, "1TB");
  assert.equal(ps5.category, "Consolas & VR");
  assert.equal(ps5.costUsd, 520);

  const used = by((item) => /^ps5$/i.test(item.model) || (item.model === "PS5" && item.condition === "usado"));
  assert.ok(used);
  assert.equal(used.condition, "usado");
  assert.equal(used.costUsd, 350);
  assert.notEqual(used.normalizedKey + used.condition, ps5.normalizedKey + ps5.condition);

  const tester = by((item) => /sauvage/i.test(item.model));
  assert.ok(tester);
  assert.equal(tester.condition, "tester");
  assert.equal(tester.category, "Perfumes");

  const pods = items.filter((item) => /airpods pro/i.test(item.model));
  assert.equal(pods.length, 2);
  assert.equal(pods.find((item) => item.costUsd === 210)?.condition, "sellado");
  assert.equal(pods.find((item) => item.costUsd === 25)?.condition, "replica");
  assert.equal(pods[0]?.category, "AirPods");

  assert.equal(
    items.some((item) => /gm imports|lista arg|apple \/ iphone/i.test(item.model)),
    false,
  );
});

check("formatos de precio USD y almacenamiento", () => {
  const items = parseWhatsAppPriceList(`
iPhone 14 128GB sellado $850
iPhone 14 128GB USD$860
iPhone 13 128 450 usd
iPhone 12 64GB u$s850
iPhone 11 64GB 320usd
MacBook Air 15 16/512 $1400
`);
  assert.deepEqual(
    items.map((item) => item.costUsd),
    [850, 860, 450, 850, 320, 1400],
  );
  assert.equal(items[0]?.condition, "sellado");
  assert.equal(items[2]?.storage, "128GB");
  assert.equal(items[4]?.storage, "64GB");
  assert.equal(items[5]?.ram, "16GB");
  assert.equal(items[5]?.storage, "512GB");
  assert.equal(items[3]?.costUsd, 850);
  assert.notEqual(items[2]?.costUsd, 128);
});

check("no mezcla el mismo modelo sellado con CPO, open box, activado, resellado o usado", () => {
  const items = parseWhatsAppPriceList(`
iPhone 13 128GB sellado $500
iPhone 13 128GB CPO $420
iPhone 13 128GB Open Box $400
iPhone 13 128GB activado $390
iPhone 13 128GB resellado $360
iPhone 13 128GB usado $300
iPhone 13 128GB semi nuevo $310
iPhone 13 128GB caja abierta $405
Perfume Sauvage réplica $20
`);
  const conditions = items
    .filter((item) => /iphone 13/i.test(item.model))
    .map((item) => item.condition);
  assert.deepEqual(conditions, [
    "sellado",
    "cpo",
    "open_box",
    "activado",
    "resellado",
    "usado",
    "usado",
    "open_box",
  ]);
  const keys = new Set(
    items
      .filter((item) => /iphone 13/i.test(item.model))
      .map((item) => `${item.normalizedKey}|${item.condition}`),
  );
  assert.equal(keys.size, 6);
  assert.equal(items.find((item) => /sauvage/i.test(item.model))?.condition, "replica");
});

check("hereda la condición de la sección y lee variantes multilínea", () => {
  const items = parseWhatsAppPriceList(`
[12/12, 10:41] Ventas Quiro: *USADOS*
PS5 Digital $340

*IPHONE*
iPhone 16 Pro Max
256GB Desert Titanium
USD 1.460

iPhone 16 Pro Max 256GB
▪️ Negro $1450
▪️ Natural Titanium USD 1470
▪️ Desert CPO $1200
`);
  assert.equal(items[0]?.model.includes("PS5"), true);
  assert.equal(items[0]?.condition, "usado");
  assert.equal(items[0]?.costUsd, 340);

  const block = items.find((item) => item.costUsd === 1460);
  assert.ok(block);
  assert.equal(block.condition, "sellado");
  assert.equal(block.storage, "256GB");
  assert.equal(block.color, "Desert Titanium");
  assert.match(block.model, /iPhone 16 Pro Max/i);

  const negro = items.find((item) => item.costUsd === 1450);
  const natural = items.find((item) => item.costUsd === 1470);
  const desertCpo = items.find((item) => item.costUsd === 1200);
  assert.equal(negro?.condition, "sellado");
  assert.equal(negro?.color, "Negro");
  assert.equal(natural?.color, "Natural Titanium");
  assert.equal(desertCpo?.condition, "cpo");
  assert.equal(negro?.normalizedKey, natural?.normalizedKey);
  assert.notEqual(
    `${negro?.normalizedKey}|${negro?.condition}`,
    `${desertCpo?.normalizedKey}|${desertCpo?.condition}`,
  );
});

check("ranking #1 #2 #3 y spread contra el segundo", () => {
  const base = {
    category: "Apple",
    storage: "256GB",
    ram: null,
    color: "Negro",
    section: "",
    rawLine: "",
    sku: null,
    normalizedKey: "iphone16promax|256gb|",
    model: "iPhone 16 Pro Max 256GB",
  };
  const offer = (
    supplierName: string,
    costUsd: number,
    condition: ParsedSupplierItem["condition"],
  ) => ({
    ...base,
    supplierName,
    supplierKey: supplierName.toLowerCase(),
    listDate: "2026-12-12",
    condition,
    costUsd,
    ramSalePriceUsd: ramSalePriceUsd(costUsd),
  });
  const groups = groupSupplierOffers([
    offer("Zentek BA", 1500, "sellado"),
    offer("Gm imports", 1450, "sellado"),
    offer("Di electronics", 1490, "sellado"),
    offer("Mayorista Cba SA", 1510, "sellado"),
    offer("Gm imports", 900, "cpo"),
    offer("Zentek BA", 880, "cpo"),
  ]);
  assert.equal(groups.length, 2);
  const sealed = groups.find((group) => group.condition === "sellado");
  assert.ok(sealed);
  assert.deepEqual(
    sealed.offers.map((row) => [row.rank, row.supplierName, row.costUsd]),
    [
      [1, "Gm imports", 1450],
      [2, "Di electronics", 1490],
      [3, "Zentek BA", 1500],
      [4, "Mayorista Cba SA", 1510],
    ],
  );
  assert.equal(sealed.supplierCount, 4);
  assert.equal(sealed.offers[0]?.spreadVsSecond, 40);
  assert.equal(sealed.offers[0]?.ramSalePriceUsd, ramSalePriceUsd(1450));
  const cpo = groups.find((group) => group.condition === "cpo");
  assert.equal(cpo?.offers[0]?.supplierName, "Zentek BA");
  assert.equal(cpo?.offers[0]?.costUsd, 880);
});

check("sync de catálogo solo toca sellados matcheados y no borra el resto", () => {
  const items = parseWhatsAppPriceList(`
iPhone 16 Pro Max 256GB $1450
iPhone 16 Pro Max 256GB CPO $980
PS5 Slim $520
Gadget Inventado 128GB $99
`);
  const products = [
    {
      id: 1,
      name: "iPhone 16 Pro Max 256GB",
      costPrice: 1000,
      price: 2000,
      stock: 0,
      storage: "256GB",
      ram: "",
    },
    {
      id: 2,
      name: "PS5 Slim",
      costPrice: 400,
      price: 600,
      stock: 4,
      storage: "",
      ram: "",
    },
    {
      id: 3,
      name: "AirPods Pro",
      costPrice: 180,
      price: 250,
      stock: 2,
      storage: "",
      ram: "",
    },
  ];
  const plan = planCatalogSync(products, items);
  const ids = plan.updates.map((row) => row.productId).sort();
  assert.deepEqual(ids, [1, 2]);
  const phone = plan.updates.find((row) => row.productId === 1);
  assert.equal(phone?.costUsd, 1450);
  assert.equal(phone?.ramSalePriceUsd, ramSalePriceUsd(1450));
  assert.equal(phone?.nextStock, 1);
  assert.equal(phone?.previousStock, 0);
  const ps5 = plan.updates.find((row) => row.productId === 2);
  assert.equal(ps5?.costUsd, 520);
  assert.equal(ps5?.nextStock, 4);
  assert.equal(
    plan.updates.some((row) => row.productId === 3),
    false,
  );
  assert.equal(
    plan.skipped.some((row) => /gadget inventado/i.test(row.model ?? "")),
    true,
  );

  const withCpo = planCatalogSync(products, items, {
    conditions: ["sellado", "cpo"],
  });
  const phoneMatches = withCpo.updates.filter((row) => row.productId === 1);
  assert.equal(phoneMatches.length, 0);
  assert.equal(
    withCpo.skipped.some((row) => row.productId === 1),
    true,
  );
});

check("APPLE AIRPODS bajo un encabezado XIAOMI sigue siendo AirPods", () => {
  const items = parseWhatsAppPriceList(`
*XIAOMI*
APPLE AIRPODS 5 $120
IPHONE 18 PRO 256GB GLACIER BLACK BURGUNDY $2000
`);
  const pods = items.find((item) => item.costUsd === 120);
  assert.ok(pods);
  assert.equal(pods.category, "AirPods");
  assert.equal(pods.model, "AirPods 5");
  assert.equal(pods.normalizedKey, "airpods-5");
  assert.equal(/xiaomi/i.test(pods.model), false);
  assert.equal(/xiaomi/i.test(pods.category), false);

  const phone = items.find((item) => item.costUsd === 2000);
  assert.ok(phone);
  assert.equal(phone.category, "iPhone");
  assert.equal(phone.model, "iPhone 18 Pro 256GB");
  assert.equal(phone.normalizedKey, "iphone-18-pro-256gb");
  assert.match(phone.color ?? "", /Glacier/);
  assert.match(phone.color ?? "", /Black/);
  assert.match(phone.color ?? "", /Burgundy/);
  assert.equal(/xiaomi/i.test(phone.model), false);
});

check("GM Imports: us675 sin signo y precio RAM 805", () => {
  const items = parseWhatsAppPriceList("🍎IPHONE 15 128gb us675");
  assert.equal(items.length, 1);
  const item = items[0];
  assert.ok(item);
  assert.equal(item.model, "iPhone 15 128GB");
  assert.equal(item.normalizedKey, "iphone-15-128gb");
  assert.equal(item.condition, "sellado");
  assert.equal(item.category, "iPhone");
  assert.equal(item.costUsd, 675);
  assert.equal(item.ramSalePriceUsd, 805);
});

check("batería y BLOQUEADO clasifican usado, no sellado", () => {
  const items = parseWhatsAppPriceList(
    "🍎IPHONE 15 256gb 89% WHITE ESIM-SIM BLOQUEADO A- us200",
  );
  assert.equal(items.length, 1);
  const item = items[0];
  assert.ok(item);
  assert.equal(item.model, "iPhone 15 256GB");
  assert.equal(item.normalizedKey, "iphone-15-256gb");
  assert.equal(item.condition, "usado");
  assert.notEqual(item.condition, "sellado");
  assert.equal(item.costUsd, 200);
  assert.match(item.color ?? "", /White/);
  assert.equal(/white|esim|bloqueado|89/i.test(item.normalizedKey), false);
});

check("el precio xN es mayorista: se toma siempre el unitario", () => {
  const items = parseWhatsAppPriceList(`
AIRPODS 4 ANC USD 145 x3 us142
🍎IPHONE 17 256gb us870 x5 us865
`);
  const pods = items.find((item) => /airpods/i.test(item.model));
  assert.ok(pods);
  assert.equal(pods.model, "AirPods 4 ANC");
  assert.equal(pods.normalizedKey, "airpods-4-anc");
  assert.equal(pods.costUsd, 145);
  assert.notEqual(pods.costUsd, 142);

  const phone = items.find((item) => /iphone 17/i.test(item.model));
  assert.ok(phone);
  assert.equal(phone.model, "iPhone 17 256GB");
  assert.equal(phone.normalizedKey, "iphone-17-256gb");
  assert.equal(phone.costUsd, 870);
  assert.notEqual(phone.costUsd, 865);
  assert.equal(phone.condition, "sellado");

  const models = parseWhatsAppPriceList(`
Insta360 X4 $350
Poco X6 Pro 8/256 $220
`);
  assert.equal(models.find((item) => item.costUsd === 350)?.model, "Insta360 X4");
  assert.equal(models.find((item) => item.costUsd === 220)?.model, "Xiaomi Poco X6 Pro 8/256GB");
});

check("AirPods 4 ANC de tres listas agrupa y rankea del más barato al más caro", () => {
  const offer = (text: string, supplierName: string) => {
    const parsed = parseWhatsAppPriceList(text);
    assert.equal(parsed.length, 1);
    const item = parsed[0];
    assert.ok(item);
    return {
      ...item,
      supplierName,
      supplierKey: supplierName.toLowerCase().replace(/\s+/g, ""),
      listDate: "2026-12-12",
    };
  };
  const groups = groupSupplierOffers([
    offer("AIRPODS 4 ANC USD 145 x3 us142", "Gm imports"),
    offer("APPLE AIRPODS 4 con cancelacion de ruido White USD 160", "GC Group"),
    offer("AirPods 4 ANC Negro $150", "Di electronics"),
  ]);
  assert.equal(groups.length, 1);
  const group = groups[0];
  assert.ok(group);
  assert.equal(group.model, "AirPods 4 ANC");
  assert.equal(group.category, "AirPods");
  assert.equal(group.normalizedKey, "airpods-4-anc");
  assert.equal(
    group.offers.every((row) => row.normalizedKey === "airpods-4-anc"),
    true,
  );
  assert.deepEqual(
    group.offers.map((row) => [row.rank, row.supplierName, row.costUsd]),
    [
      [1, "Gm imports", 145],
      [2, "Di electronics", 150],
      [3, "GC Group", 160],
    ],
  );
  const savings = runnerUpSavings(group.offers);
  assert.equal(savings.kind, "savings");
  assert.equal(savings.amountUsd, 5);
  assert.equal(savings.percent, 3.3);
  assert.equal(savings.runnerUpName, "Di electronics");
  assert.equal(group.offers[0]?.spreadVsSecond, 5);
  assert.match(group.offers[1]?.color ?? "", /Negro/);
  assert.match(group.offers[2]?.color ?? "", /White/);
  assert.equal(/white|negro|cancelacion/i.test(group.normalizedKey), false);
});

check("iPhone Duo conserva SIM física y descarta el ruido eSIM", () => {
  const withSim = parseWhatsAppPriceList("iPhone Duo 256GB SIM física + eSIM $900")[0];
  assert.equal(withSim?.model, "iPhone Duo 256GB (SIM física + eSIM)");
  assert.equal(withSim?.normalizedKey, "iphone-duo-256gb-sim-fisica-esim");
  const esimOnly = parseWhatsAppPriceList("iPhone Duo 256GB eSIM Black $910")[0];
  assert.equal(esimOnly?.model, "iPhone Duo 256GB");
  assert.equal(esimOnly?.normalizedKey, "iphone-duo-256gb");
  assert.equal(esimOnly?.color, "Black");
});

check("formatea 24ram como 24GB RAM en MacBook", () => {
  const items = parseWhatsAppPriceList(`
MACBOOK PRO 14” M5 24ram 1TB $2200
MacBook Air 13 16ram 256GB $900
Notebook 8ram 256 $400
Notebook 32ram 1TB $1100
Samsung A56 8/256 $300
MacBook Pro 14 M4 24/1TB $2100
`);
  const pro = items.find((item) => /m5/i.test(item.model));
  assert.ok(pro);
  assert.equal(pro.model, 'MacBook Pro 14" M5 24GB RAM 1TB');
  assert.equal(pro.ram, "24GB");
  assert.equal(pro.storage, "1TB");
  assert.equal(/24ram|24\/1TB/i.test(pro.model), false);

  const air = items.find((item) => /16GB RAM/.test(item.model) && /air/i.test(item.model));
  assert.ok(air);
  assert.equal(air.ram, "16GB");

  const eight = items.find((item) => /8GB RAM/.test(item.model));
  const thirtyTwo = items.find((item) => /32GB RAM/.test(item.model));
  assert.ok(eight);
  assert.ok(thirtyTwo);
  assert.equal(eight.ram, "8GB");
  assert.equal(thirtyTwo.ram, "32GB");

  const phone = items.find((item) => /a56/i.test(item.model));
  assert.ok(phone);
  assert.equal(phone.ram, "8GB");
  assert.equal(phone.storage, "256GB");
  assert.equal(/8GB RAM/.test(phone.model), false);

  const slash = items.find((item) => /m4/i.test(item.model));
  assert.ok(slash);
  assert.match(slash.model, /24GB RAM/);
  assert.match(slash.model, /1TB/);
});

check("no mezcla generaciones ni armazones de Ray-Ban Meta", () => {
  const items = parseWhatsAppPriceList(`
RAYBAN META GEN 2 WAYFARER SHINY BLACK GREEN us390
Rayban Meta Wayfarer 3Gen $590
Rayban Meta Skyler Gen 1 $320
Ray-Ban Meta Headliner 2da gen Transitions Polarizado Large 53mm $640
`);
  const gen2 = items.find((item) => item.costUsd === 390);
  const gen3 = items.find((item) => item.costUsd === 590);
  assert.ok(gen2);
  assert.ok(gen3);
  assert.equal(gen2.model, "Ray-Ban Meta Wayfarer Gen 2");
  assert.equal(gen3.model, "Ray-Ban Meta Wayfarer Gen 3");
  assert.notEqual(gen2.normalizedKey, gen3.normalizedKey);
  assert.equal(/black|green|shiny/.test(gen2.normalizedKey), false);

  const skyler = items.find((item) => item.costUsd === 320);
  assert.equal(skyler?.model, "Ray-Ban Meta Skyler Gen 1");
  assert.notEqual(skyler?.normalizedKey, gen2.normalizedKey);

  const extra = items.find((item) => item.costUsd === 640);
  assert.equal(
    extra?.model,
    "Ray-Ban Meta Headliner Gen 2 Transitions Polarized Large 53mm",
  );
  assert.notEqual(extra?.normalizedKey, gen2.normalizedKey);
});

check("conserva la generación en Pencil, AirPods, Quest y Kindle", () => {
  const items = parseWhatsAppPriceList(`
Apple Pencil 2nd gen $129
Apple Pencil 1ST GEN $99
Apple Pencil USB-C $79
APPLE PENCIL GEN 1 $97
AirPods Pro 2 $210
AirPods Pro 3 $249
AirPods 3ra gen $149
AirPods 2da generación $98
Meta Quest 2 $200
Meta Quest 3 $350
Meta Quest 3S $300
Kindle Paperwhite 11th gen $120
Kindle Paperwhite 12th generation $140
`);
  const model = (cost: number) => items.find((item) => item.costUsd === cost);
  assert.equal(model(129)?.model, "Apple Pencil Gen 2");
  assert.equal(model(99)?.model, "Apple Pencil Gen 1");
  assert.match(model(79)?.model ?? "", /USB-C/);
  assert.equal(model(99)?.normalizedKey, model(97)?.normalizedKey);
  assert.notEqual(model(99)?.normalizedKey, model(129)?.normalizedKey);
  assert.notEqual(model(79)?.normalizedKey, model(129)?.normalizedKey);
  assert.match(model(210)?.model ?? "", /Pro 2/);
  assert.match(model(249)?.model ?? "", /Pro 3/);
  assert.match(model(149)?.model ?? "", /Gen 3/);
  assert.match(model(98)?.model ?? "", /Gen 2/);
  assert.notEqual(model(210)?.normalizedKey, model(249)?.normalizedKey);
  assert.notEqual(model(98)?.normalizedKey, model(149)?.normalizedKey);
  assert.match(model(200)?.model ?? "", /Quest 2/);
  assert.match(model(350)?.model ?? "", /Quest 3/);
  assert.match(model(300)?.model ?? "", /Quest 3S/);
  assert.notEqual(model(200)?.normalizedKey, model(350)?.normalizedKey);
  assert.notEqual(model(350)?.normalizedKey, model(300)?.normalizedKey);
  assert.match(model(120)?.model ?? "", /Gen 11/);
  assert.match(model(140)?.model ?? "", /Gen 12/);
  assert.notEqual(model(120)?.normalizedKey, model(140)?.normalizedKey);
});

check("el sync usa el sellado más barato y el borrador queda inactivo", () => {
  const parsed = parseWhatsAppPriceList(`
iPhone 16 Pro Max 256GB $1450
iPhone 16 Pro Max 256GB $1500
iPhone 16 Pro Max 256GB CPO $900
Gadget Inventado 128GB $99
`);
  const named: SupplierOffer[] = parsed.map((item) => ({
    ...item,
    supplierName:
      item.costUsd === 1450 ? "Gm imports" : item.costUsd === 1500 ? "Zentek BA" : "Di electronics",
    supplierKey:
      item.costUsd === 1450 ? "gmimports" : item.costUsd === 1500 ? "zentekba" : "dielectronics",
    listDate: "2026-12-12",
  }));
  const plan = planBestSealedCatalogSync(
    [
      {
        id: 7,
        name: "iPhone 16 Pro Max 256GB",
        costPrice: 1000,
        price: 2000,
        stock: 0,
        storage: "256GB",
        ram: "",
      },
      {
        id: 8,
        name: "AirPods Pro",
        costPrice: 180,
        price: 250,
        stock: 2,
        storage: "",
        ram: "",
      },
    ],
    named,
  );
  assert.equal(plan.preview.length, 1);
  const row = plan.preview[0];
  assert.ok(row);
  assert.equal(row.product_id, 7);
  assert.equal(row.supplier_name, "Gm imports");
  assert.equal(row.next_cost_usd, 1450);
  assert.equal(row.next_price_usd, Math.round((1450 / 0.87 + 30) / 5) * 5);
  assert.equal(row.previous_stock, 0);
  assert.equal(row.next_stock, 1);
  assert.equal(row.changed, true);

  const draft = buildDraftProduct({
    model: 'MacBook Pro 14" M5 24GB RAM 1TB',
    category: "MacBook",
    supplierName: "Gm imports",
    costUsd: 2200,
    storage: "1TB",
    ram: "24GB",
    color: null,
    catalogCategories: [{ id: "macbooks", name: "MacBooks" }],
  });
  assert.equal(draft.active, false);
  assert.equal(draft.stock, 0);
  assert.equal(draft.image_url, null);
  assert.equal(draft.description, "");
  assert.equal(draft.category, "macbooks");
  assert.equal(draft.brand, "Apple");
  assert.equal(draft.price, ramSalePriceUsd(2200));
});

if (failed > 0) {
  console.error(`\n${failed} chequeo(s) fallaron`);
  process.exit(1);
}

console.log("\nParser, fórmula y sync OK");
