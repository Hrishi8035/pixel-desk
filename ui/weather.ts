export let sky: any = null;
try {
  sky = JSON.parse(localStorage.weather || "null");
} catch {}
let pending = false,
  attempt = 0;
export async function weather(city: string, force = false) {
  if (
    !city ||
    pending ||
    (!force &&
      (Date.now() - attempt < 300000 ||
        (sky?.city === city && Date.now() - sky.at < 1800000)))
  )
    return;
  pending = true;
  attempt = Date.now();
  try {
    const get = async (url: string) =>
      (await fetch(url, { signal: AbortSignal.timeout(10000) })).json();
    const { latitude, longitude, name } = (
      await get(
        "https://geocoding-api.open-meteo.com/v1/search?count=1&name=" +
          encodeURIComponent(city),
      )
    ).results[0];
    const { current, daily } = await get(
      "https://api.open-meteo.com/v1/forecast?latitude=" +
        latitude +
        "&longitude=" +
        longitude +
        "&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=auto",
    );
    const n = current.weather_code;
    sky = {
      name,
      city,
      temp: Math.round(current.temperature_2m),
      high: Math.round(daily.temperature_2m_max[0]),
      low: Math.round(daily.temperature_2m_min[0]),
      condition:
        n === 0
          ? "Clear"
          : n < 4
            ? "Cloudy"
            : n < 50
              ? "Fog"
              : n < 70
                ? "Rain"
                : n < 80
                  ? "Snow"
                  : n < 85
                    ? "Showers"
                    : n < 90
                      ? "Snow"
                      : "Storm",
      wet: n >= 50,
      at: Date.now(),
    };
    localStorage.weather = JSON.stringify(sky);
  } catch {
    if (sky) sky.failed = true;
  } finally {
    pending = false;
  }
}
