/** País: sirve para el número de emergencias, el indicativo del teléfono y el patrocinador. Se deduce de la zona horaria del celular y se queda en él. */
type Tel = [string, string];
/** sos: verificado con dos listas públicas en diciembre de 2026. len: cifras del número local, sin el 0 inicial. */
export type Country = { cc: string; name: string; sos: Tel[]; dial: string; len: number; tz: RegExp };
const C = (cc: string, name: string, sos: Tel[], dial: string, len: number, tz: RegExp): Country => ({ cc, name, sos, dial, len, tz });
const E = "emergencias", A = "ambulancia", P = "policía", US = /^(America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Detroit|Anchorage|Boise|Indiana|Kentucky|North_Dakota)|Pacific\/Honolulu)/;
export const COUNTRIES: Country[] = [
  C("AR", "Argentina", [["911", E], ["107", A]], "549", 10, /^America\/(Argentina|Buenos_Aires|Cordoba|Mendoza|Rosario|Catamarca|Jujuy)/),
  C("BO", "Bolivia", [["911", E]], "591", 8, /^America\/La_Paz/),
  C("CL", "Chile", [["131", A], ["133", "Carabineros"]], "56", 9, /^(America\/(Santiago|Punta_Arenas|Coyhaique)|Pacific\/Easter)/),
  C("CO", "Colombia", [["123", E]], "57", 10, /^America\/Bogota/),
  C("CR", "Costa Rica", [["911", E]], "506", 8, /^America\/Costa_Rica/),
  C("CU", "Cuba", [["104", A], ["106", P]], "53", 8, /^(America\/Havana|Cuba)/),
  C("EC", "Ecuador", [["911", E]], "593", 9, /^(America\/Guayaquil|Pacific\/Galapagos)/),
  C("SV", "El Salvador", [["911", E], ["132", A]], "503", 8, /^America\/El_Salvador/),
  C("ES", "España", [["112", E]], "34", 9, /^(Europe\/Madrid|Atlantic\/Canary|Africa\/Ceuta)/),
  C("US", "Estados Unidos", [["911", E]], "1", 10, US),
  C("GT", "Guatemala", [["122", "bomberos y ambulancia"], ["110", P]], "502", 8, /^America\/Guatemala/),
  C("HN", "Honduras", [["911", E]], "504", 8, /^America\/Tegucigalpa/),
  C("MX", "México", [["911", E]], "52", 10, /^America\/(Mexico_City|Monterrey|Merida|Cancun|Chihuahua|Ciudad_Juarez|Hermosillo|Mazatlan|Tijuana|Ojinaga|Matamoros|Bahia_Banderas)/),
  C("NI", "Nicaragua", [["128", A], ["118", P]], "505", 8, /^America\/Managua/),
  C("PA", "Panamá", [["911", E]], "507", 8, /^America\/Panama/),
  C("PY", "Paraguay", [["911", E], ["141", A]], "595", 9, /^America\/Asuncion/),
  C("PE", "Perú", [["106", A], ["105", P]], "51", 9, /^America\/Lima/),
  C("PR", "Puerto Rico", [["911", E]], "1", 10, /^America\/Puerto_Rico/),
  C("DO", "República Dominicana", [["911", E]], "1", 10, /^America\/Santo_Domingo/),
  C("UY", "Uruguay", [["911", E], ["105", A]], "598", 8, /^America\/Montevideo/),
  C("VE", "Venezuela", [["911", E]], "58", 10, /^America\/Caracas/),
];
export const byZone = (tz: string) => COUNTRIES.find(c => c.tz.test(tz)) ?? null;
/** En otro país: el 112 lo reconoce la mayoría de los celulares y lo pasa al número local. */
export const OTHER: Tel[] = [["112", "emergencias desde celular"]];
const zone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone ?? ""; } catch { return ""; } };
const saved = () => { try { return localStorage.getItem("country"); } catch { return null; } };
export const place = $state({ cc: saved() ?? byZone(zone())?.cc ?? "" });
export const country = () => COUNTRIES.find(c => c.cc === place.cc) ?? null;
export function setCountry(cc: string) { place.cc = cc; try { localStorage.setItem("country", cc); } catch { /* */ } }
