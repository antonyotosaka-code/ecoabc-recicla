import { describe, expect, it } from "vitest";

import { calcAmount, extractCode } from "@/lib/format";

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
