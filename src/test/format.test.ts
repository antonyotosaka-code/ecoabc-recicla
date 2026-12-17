import { describe, expect, it } from "vitest";

import {
  calcAmount,
  canCancelPickup,
  extractCode,
  nextPickupDate,
  pickupStatusLabel,
} from "@/lib/format";

describe("monto de una compra", () => {
  it("por kilo: peso por el precio por kilo", () => {
    expect(calcAmount(2.5, 1.2)).toBe(3);
  });
  it("por botella: cantidad por el precio por botella", () => {
    expect(calcAmount(12, 0.1)).toBe(1.2);
  });
  it("redondea a céntimos", () => {
    expect(calcAmount(1.35, 1.1)).toBe(1.49);
  });
});

describe("código de una compra", () => {
  it("lo lee del enlace del QR", () => {
    expect(extractCode("https://ecoabc.app/escanear?codigo=ABCD2345")).toBe("ABCD2345");
  });
  it("acepta el código escrito a mano", () => {
    expect(extractCode(" abcd-2345 ")).toBe("ABCD2345");
  });
  it("rechaza textos que no son un código", () => {
    expect(extractCode("hola")).toBeNull();
  });
});

describe("día de recojo a domicilio", () => {
  it("es el sábado siguiente", () => {
    expect(nextPickupDate(new Date("2026-12-15T20:36:00Z"))).toBe("2026-12-19");
  });
  it("lo pedido un sábado pasa al sábado de la semana siguiente", () => {
    expect(nextPickupDate(new Date("2026-12-19T15:00:00Z"))).toBe("2026-12-26");
  });
  it("lo pedido hasta el viernes entra en la ruta de ese sábado", () => {
    expect(nextPickupDate(new Date("2026-12-18T23:00:00Z"))).toBe("2026-12-19");
  });
  it("usa la hora de Lima", () => {
    expect(nextPickupDate(new Date("2026-12-19T03:00:00Z"))).toBe("2026-12-19");
  });
});

describe("estado de un recojo", () => {
  it("se muestra con los nombres que ve el usuario", () => {
    expect(
      (["requested", "scheduled", "on_the_way", "collected", "cancelled"] as const).map(
        pickupStatusLabel,
      ),
    ).toEqual(["Pendiente", "Programado", "Recolector en camino", "Recogido", "Cancelado"]);
  });
  it("se puede cancelar solo antes de que el recolector salga", () => {
    expect(canCancelPickup("requested")).toBe(true);
    expect(canCancelPickup("scheduled")).toBe(true);
    expect(canCancelPickup("on_the_way")).toBe(false);
    expect(canCancelPickup("collected")).toBe(false);
  });
});
