import { describe, it, expect, vi } from "vitest";
import { RegisterEntryUseCase } from "../../modules/Parking/application/use-cases/RegisterEntryUseCase";
import { RegisterExitUseCase } from "../../modules/Parking/application/use-cases/RegisterExitUseCase";
import { RegisterEntryVisitorUseCase } from "../../modules/Parking/application/use-cases/RegisterEntryVisitorUseCase";
import { RegisterExitVisitorUseCase } from "../../modules/Parking/application/use-cases/RegisterExitVisitorUseCase";

const vehicle = { plate: "aqo86g", type: "moto", is_authorized: true };
const zone = { id: 1, vehicleType: "moto", totalCapacity: 20, availableSpaces: 20 };

function zonesMock() {
  return {
    findParkingZoneByVehicleType: vi.fn().mockResolvedValue(zone),
    occupySpace: vi.fn().mockResolvedValue(true),
    releaseSpace: vi.fn().mockResolvedValue(true),
  };
}

// ---------- Vehículos de la comunidad ----------

function setupEntry() {
  const vehicles = { getVehicleByPlate: vi.fn().mockResolvedValue(vehicle) };
  const zones = zonesMock();
  const records = {
    findOpenRecordByPlate: vi.fn().mockResolvedValue(null),
    saveAccessRecord: vi.fn().mockImplementation(async (record) => record),
  };
  return { vehicles, zones, records, useCase: new RegisterEntryUseCase(vehicles as any, zones as any, records as any) };
}

function setupExit() {
  const record = { id: 5, zoneType: "moto", registerExit: vi.fn() };
  const records = {
    findOpenRecordByPlate: vi.fn().mockResolvedValue(record),
    closeAccessRecord: vi.fn().mockResolvedValue(true),
  };
  const zones = zonesMock();
  return { record, records, zones, useCase: new RegisterExitUseCase(records as any, zones as any) };
}

describe("RegisterEntryUseCase", () => {
  // TC14
  it("registra el ingreso y reserva un puesto de la zona", async () => {
    const { zones, records, useCase } = setupEntry();
    const result = await useCase.execute("aqo86g");

    expect(zones.occupySpace).toHaveBeenCalledWith(1);
    expect(records.saveAccessRecord).toHaveBeenCalledTimes(1);
    expect(result.plate).toBe("aqo86g");
  });

  // TC15
  it("rechaza el ingreso si la zona no tiene puestos y no crea registro", async () => {
    const { zones, records, useCase } = setupEntry();
    zones.occupySpace.mockResolvedValue(false);

    await expect(useCase.execute("aqo86g")).rejects.toThrow("No hay espacios disponibles");
    expect(records.saveAccessRecord).not.toHaveBeenCalled();
  });

  it("rechaza un vehículo que no existe", async () => {
    const { vehicles, zones, useCase } = setupEntry();
    vehicles.getVehicleByPlate.mockResolvedValue(null);

    await expect(useCase.execute("zzz999")).rejects.toThrow("Vehículo no encontrado");
    expect(zones.occupySpace).not.toHaveBeenCalled();
  });

  it("rechaza un vehículo sin autorización", async () => {
    const { vehicles, zones, useCase } = setupEntry();
    vehicles.getVehicleByPlate.mockResolvedValue({ ...vehicle, is_authorized: false });

    await expect(useCase.execute("aqo86g")).rejects.toThrow("Vehículo no autorizado");
    expect(zones.occupySpace).not.toHaveBeenCalled();
  });

  it("rechaza el ingreso si el vehículo ya está dentro", async () => {
    const { records, zones, useCase } = setupEntry();
    records.findOpenRecordByPlate.mockResolvedValue({ id: 9 });

    await expect(useCase.execute("aqo86g")).rejects.toThrow("ya se encuentra dentro");
    expect(zones.occupySpace).not.toHaveBeenCalled();
  });

  it("rechaza si no hay zona para ese tipo de vehículo", async () => {
    const { zones, useCase } = setupEntry();
    zones.findParkingZoneByVehicleType.mockResolvedValue(null);

    await expect(useCase.execute("aqo86g")).rejects.toThrow("No existe una zona");
    expect(zones.occupySpace).not.toHaveBeenCalled();
  });

  it("si el registro no se guarda, el puesto reservado se libera", async () => {
    const { zones, records, useCase } = setupEntry();
    records.saveAccessRecord.mockRejectedValue(new Error("índice único"));

    await expect(useCase.execute("aqo86g")).rejects.toThrow("índice único");
    expect(zones.releaseSpace).toHaveBeenCalledWith(1);
  });
});

describe("RegisterExitUseCase", () => {
  // TC16
  it("registra la salida y libera el puesto", async () => {
    const { record, zones, useCase } = setupExit();
    const result = await useCase.execute("aqo86g");

    expect(record.registerExit).toHaveBeenCalled();
    expect(zones.releaseSpace).toHaveBeenCalledWith(1);
    expect(result).toBe(record);
  });

  // TC17
  it("rechaza la salida de un vehículo que no está dentro y no toca la zona", async () => {
    const { records, zones, useCase } = setupExit();
    records.findOpenRecordByPlate.mockResolvedValue(null);

    await expect(useCase.execute("xyz123")).rejects.toThrow("no se encuentra dentro del parqueadero");
    expect(zones.releaseSpace).not.toHaveBeenCalled();
  });

  // TC18
  it("con dos salidas simultáneas solo una libera el puesto", async () => {
    const { records, zones, useCase } = setupExit();
    records.closeAccessRecord.mockResolvedValueOnce(true).mockResolvedValueOnce(false);

    const results = await Promise.allSettled([useCase.execute("aqo86g"), useCase.execute("aqo86g")]);

    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
    expect(zones.releaseSpace).toHaveBeenCalledTimes(1);
  });

  it("falla si la zona del registro ya no existe y no cierra el registro", async () => {
    const { records, zones, useCase } = setupExit();
    zones.findParkingZoneByVehicleType.mockResolvedValue(null);

    await expect(useCase.execute("aqo86g")).rejects.toThrow("Zona no encontrada");
    expect(records.closeAccessRecord).not.toHaveBeenCalled();
  });
});

// ---------- Visitantes ----------

const visitor = { id: 7, type_vehicle: "moto", plate_vehicle_visitor: "ABC123" };

function setupVisitorEntry() {
  const visitors = { findById: vi.fn().mockResolvedValue(visitor) };
  const zones = zonesMock();
  const records = {
    findOpenRecordByVisitorId: vi.fn().mockResolvedValue(null),
    saveAccessRecord: vi.fn().mockImplementation(async (record) => record),
  };
  return { visitors, zones, records, useCase: new RegisterEntryVisitorUseCase(visitors as any, zones as any, records as any) };
}

function setupVisitorExit() {
  const record = { id: 8, zoneType: "moto", registerExit: vi.fn() };
  const records = {
    findOpenRecordByVisitorId: vi.fn().mockResolvedValue(record),
    closeAccessRecord: vi.fn().mockResolvedValue(true),
  };
  const zones = zonesMock();
  return { record, records, zones, useCase: new RegisterExitVisitorUseCase(records as any, zones as any) };
}

describe("RegisterEntryVisitorUseCase", () => {
  it("registra el ingreso del visitante con su placa", async () => {
    const { zones, useCase } = setupVisitorEntry();
    const result = await useCase.execute(7);

    expect(zones.occupySpace).toHaveBeenCalledWith(1);
    expect(result.plate).toBe("ABC123");
    expect(result.visitorId).toBe(7);
  });

  it("un visitante sin placa (bicicleta) se registra con placa null, no vacía", async () => {
    const { visitors, useCase } = setupVisitorEntry();
    visitors.findById.mockResolvedValue({ ...visitor, plate_vehicle_visitor: "" });

    const result = await useCase.execute(7);
    expect(result.plate).toBeNull();
  });

  it("rechaza un visitante que no existe", async () => {
    const { visitors, zones, useCase } = setupVisitorEntry();
    visitors.findById.mockResolvedValue(null);

    await expect(useCase.execute(99)).rejects.toThrow("Usuario no encontrado");
    expect(zones.occupySpace).not.toHaveBeenCalled();
  });

  it("rechaza el ingreso si el visitante ya está dentro", async () => {
    const { records, zones, useCase } = setupVisitorEntry();
    records.findOpenRecordByVisitorId.mockResolvedValue({ id: 3 });

    await expect(useCase.execute(7)).rejects.toThrow("ya se encuentra dentro");
    expect(zones.occupySpace).not.toHaveBeenCalled();
  });

  it("rechaza el ingreso si la zona no tiene puestos", async () => {
    const { zones, records, useCase } = setupVisitorEntry();
    zones.occupySpace.mockResolvedValue(false);

    await expect(useCase.execute(7)).rejects.toThrow("No hay espacios disponibles");
    expect(records.saveAccessRecord).not.toHaveBeenCalled();
  });

  it("si el registro no se guarda, el puesto reservado se libera", async () => {
    const { zones, records, useCase } = setupVisitorEntry();
    records.saveAccessRecord.mockRejectedValue(new Error("índice único"));

    await expect(useCase.execute(7)).rejects.toThrow("índice único");
    expect(zones.releaseSpace).toHaveBeenCalledWith(1);
  });
});

describe("RegisterExitVisitorUseCase", () => {
  it("registra la salida del visitante y libera el puesto", async () => {
    const { record, zones, useCase } = setupVisitorExit();
    const result = await useCase.execute(7);

    expect(record.registerExit).toHaveBeenCalled();
    expect(zones.releaseSpace).toHaveBeenCalledWith(1);
    expect(result).toBe(record);
  });

  it("rechaza la salida de un visitante que no está dentro", async () => {
    const { records, zones, useCase } = setupVisitorExit();
    records.findOpenRecordByVisitorId.mockResolvedValue(null);

    await expect(useCase.execute(7)).rejects.toThrow("no se encuentra dentro del parqueadero");
    expect(zones.releaseSpace).not.toHaveBeenCalled();
  });

  it("con dos salidas simultáneas solo una libera el puesto", async () => {
    const { records, zones, useCase } = setupVisitorExit();
    records.closeAccessRecord.mockResolvedValueOnce(true).mockResolvedValueOnce(false);

    const results = await Promise.allSettled([useCase.execute(7), useCase.execute(7)]);

    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(zones.releaseSpace).toHaveBeenCalledTimes(1);
  });
});