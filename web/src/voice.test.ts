import { expect, test } from "vitest";
import { pickVoice } from "./voice.svelte";
const v = (lang: string, localService = true) => ({ lang, localService });
test("reconoce el español de Android, con guion bajo", () => {
  expect(pickVoice([v("en_US"), v("es_ES"), v("es_US")])?.lang).toBe("es_US");
  expect(pickVoice([v("es-ES"), v("es-MX", false)])?.lang).toBe("es-ES");
  expect(pickVoice([v("en-US"), v("et_EE")])).toBeUndefined();
});
