import { bindings, defineConfig, exports } from "cf/config";

const ACCOUNT_ID = "eb7edc81b33d5f40d1f026bfd37f3a49";
const D1_DATABASE_ID = "9f4dde3a-c017-4f06-89ac-15a6b9ea1b9b";

const liveDurableObjects = {
  PairingObject: exports.durableObject({ storage: "sqlite" }),
  ClientGatewayObject: exports.durableObject({ storage: "sqlite" }),
  WalkieGroupObject: exports.durableObject({ storage: "sqlite" }),
};

function durableObjectBindings(worker: string) {
  return {
    PAIRING_OBJECT: bindings.durableObject({ worker, exportName: "PairingObject" }),
    CLIENT_GATEWAY: bindings.durableObject({ worker, exportName: "ClientGatewayObject" }),
    WALKIE_GROUP: bindings.durableObject({ worker, exportName: "WalkieGroupObject" }),
  };
}

export default defineConfig((ctx) => {
  switch (ctx.mode) {
    case "production": {
      const name = "backend-production";
      return {
        accountId: ACCOUNT_ID,
        worker: {
          name,
          entrypoint: "build/index.js",
          compatibilityDate: "2026-09-29",
          workersDev: false,
          previewUrls: false,
          domains: ["dashboard-api.solvepao.com"],
          observability: {
            enabled: true,
            headSamplingRate: 1,
          },
          exports: liveDurableObjects,
          env: {
            ENVIRONMENT: bindings.text("production"),
            FRONTEND_ORIGINS: bindings.text("https://homehub.solvepao.com,https://nest.solvepao.com"),
            WALKIE_SFU_APP_ID: bindings.text("774c931c1853103a255484ccb0c9ee48"),
            WALKIE_TURN_KEY_ID: bindings.text("91d1cc4024aa3635617909f27c625ba5"),
            dashboard: bindings.d1({
              name: "dashboard",
              id: D1_DATABASE_ID,
            }),
            ...durableObjectBindings(name),
          },
        },
      };
    }
    default: {
      const name = "backend";
      return {
        worker: {
          name,
          entrypoint: "build/index.js",
          compatibilityDate: "2026-09-29",
          exports: liveDurableObjects,
          env: {
            ENVIRONMENT: bindings.text("dev"),
            dashboard: bindings.d1({
              name: "dashboard",
              id: D1_DATABASE_ID,
            }),
            ...durableObjectBindings(name),
          },
        },
      };
    }
  }
});
