import { checkCertificate, type Bundle } from "./verify.js";

self.onmessage = async ({ data }: MessageEvent<Bundle>) => {
  self.postMessage(await checkCertificate(data));
};
