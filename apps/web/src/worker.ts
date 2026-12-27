import { ENGINE_VERSION } from "@gaptrace/engine";

postMessage({ type: "ready", engineVersion: ENGINE_VERSION });
