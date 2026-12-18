<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch, type Component } from "vue";
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudHail,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Droplets,
  MapPin,
  Moon,
  RefreshCw,
  Sun,
  Sunrise,
  Thermometer,
  ThermometerSnowflake,
  Wind,
} from "@lucide/vue";
import { fetchCurrentWeather, type CurrentWeather, type WeatherEffectType } from "../../services/weatherApi";
import type { WeatherCityItem, WeatherWidgetConfig } from "../../types/widget";
import { useOrientationLock } from "../../composables/useOrientationLock";
import { syncWeatherTheme } from "../../composables/useTheme";
import WeatherEffects from "./WeatherEffects.vue";

const props = defineProps<{
  config: WeatherWidgetConfig;
}>();

const { isPortrait } = useOrientationLock();

const currentCityIndex = ref(0);
const direction = ref<"left" | "right">("left");
const isAnimating = ref(false);
let animationTimer: ReturnType<typeof setTimeout> | undefined;

const citiesList = computed<WeatherCityItem[]>(() => {
  if (props.config.cities && props.config.cities.length > 0) {
    return props.config.cities;
  }
  return [
    {
      city: props.config.city || "Unknown",
      country: props.config.country,
      admin1: props.config.admin1,
      latitude: props.config.latitude ?? 0,
      longitude: props.config.longitude ?? 0,
    },
  ];
});

const currentCity = computed<WeatherCityItem>(() => {
  const list = citiesList.value;
  const idx = currentCityIndex.value < list.length ? currentCityIndex.value : 0;
  return list[idx];
});

function getCityKey(city: WeatherCityItem): string {
  return `${city.city}_${city.latitude.toFixed(4)}_${city.longitude.toFixed(4)}`;
}

const currentCityKey = computed(() => {
  return `${getCityKey(currentCity.value)}_${currentCityIndex.value}`;
});

const transitionName = computed(() => {
  return direction.value === "left" ? "h-slide-left" : "h-slide-right";
});

function goToCityIndex(nextIndex: number, forcedDirection?: "left" | "right"): void {
  const list = citiesList.value;
  if (list.length <= 1) return;
  const current = currentCityIndex.value;
  if (nextIndex === current) return;

  if (forcedDirection) {
    direction.value = forcedDirection;
  } else {
    direction.value = nextIndex > current ? "left" : "right";
  }

  isAnimating.value = true;
  if (animationTimer) clearTimeout(animationTimer);
  animationTimer = setTimeout(() => {
    isAnimating.value = false;
  }, 400);

  currentCityIndex.value = nextIndex;
}

function nextCity(): void {
  const list = citiesList.value;
  if (list.length <= 1) return;
  const nextIdx = (currentCityIndex.value + 1) % list.length;
  goToCityIndex(nextIdx, "left");
}

function prevCity(): void {
  const list = citiesList.value;
  if (list.length <= 1) return;
  const prevIdx = (currentCityIndex.value - 1 + list.length) % list.length;
  goToCityIndex(prevIdx, "right");
}

// Gesture Handling
let touchStartX = 0;
let touchStartY = 0;
const SWIPE_THRESHOLD = 30; // Minimum horizontal distance in px to trigger city switch
const WHEEL_THRESHOLD = 18; // Minimum wheel deltaX to trigger city switch

function onTouchStart(e: TouchEvent): void {
  if (e.touches.length > 0) {
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }
}

function onTouchCancel(): void {
  touchStartX = 0;
  touchStartY = 0;
}

function onTouchEnd(e: TouchEvent): void {
  if (
    e.changedTouches.length === 0 ||
    isAnimating.value ||
    citiesList.value.length <= 1
  ) {
    return;
  }

  const rawDeltaX = e.changedTouches[0].clientX - touchStartX;
  const rawDeltaY = e.changedTouches[0].clientY - touchStartY;

  // Account for CSS rotate(90deg) when portrait orientation lock is active:
  // In rotated mode, visual Y delta corresponds to -rawDeltaX and visual X to rawDeltaY.
  const visualDeltaY = isPortrait.value ? -rawDeltaX : rawDeltaY;
  const visualDeltaX = isPortrait.value ? rawDeltaY : rawDeltaX;

  // Verify swipe is primarily horizontal along the panel's visual axis
  if (
    Math.abs(visualDeltaX) > Math.abs(visualDeltaY) &&
    Math.abs(visualDeltaX) >= SWIPE_THRESHOLD
  ) {
    if (visualDeltaX < 0) {
      // Swiped LEFT -> advance to next city
      nextCity();
    } else {
      // Swiped RIGHT -> return to previous city
      prevCity();
    }
  }
}

let wheelCooldown = false;
let wheelCooldownTimer: ReturnType<typeof setTimeout> | undefined;

function onWheel(e: WheelEvent): void {
  if (
    wheelCooldown ||
    isAnimating.value ||
    citiesList.value.length <= 1
  ) {
    return;
  }

  // Only react to horizontal wheel/trackpad swipe
  if (
    Math.abs(e.deltaX) >= WHEEL_THRESHOLD &&
    Math.abs(e.deltaX) > Math.abs(e.deltaY)
  ) {
    wheelCooldown = true;
    if (wheelCooldownTimer) clearTimeout(wheelCooldownTimer);
    wheelCooldownTimer = setTimeout(() => {
      wheelCooldown = false;
    }, 400);

    if (e.deltaX > 0) {
      nextCity();
    } else {
      prevCity();
    }
  }
}

// Reactive Weather Storage per City
const weatherMap = ref<Record<string, CurrentWeather>>({});
const loadingMap = ref<Record<string, boolean>>({});
const errorMap = ref<Record<string, string | null>>({});

const aborters = new Map<string, AbortController>();
let refreshTimer: ReturnType<typeof setInterval> | undefined;

const REFRESH_MS = 30 * 60 * 1000;

interface CachedWeatherData {
  weather: CurrentWeather;
  timestamp: number;
}

function getCacheKey(lat: number, lon: number): string {
  return `mo_weather_cache_${lat.toFixed(4)}_${lon.toFixed(4)}`;
}

function loadFromCache(lat: number, lon: number): CachedWeatherData | null {
  try {
    const raw = localStorage.getItem(getCacheKey(lat, lon));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedWeatherData;
    if (parsed?.weather && typeof parsed.timestamp === "number") {
      return parsed;
    }
  } catch {
    // Ignore JSON or storage errors
  }
  return null;
}

function saveToCache(lat: number, lon: number, data: CurrentWeather): void {
  try {
    const payload: CachedWeatherData = {
      weather: data,
      timestamp: Date.now(),
    };
    localStorage.setItem(getCacheKey(lat, lon), JSON.stringify(payload));
  } catch {
    // Storage quota exceeded or disabled
  }
}

interface ConditionStyle {
  label: string;
  icon: Component;
  gradient: string;
  effect: WeatherEffectType;
}

function conditionFor(
  code: number,
  isDay: boolean,
  temp?: number,
  aqi?: number,
  windSpeed?: number
): ConditionStyle {
  // 1. Sandstorm / Dust (WMO 04-09, 30-35, or high particulate dust with high wind)
  if (
    (code >= 4 && code <= 9) ||
    (code >= 30 && code <= 35) ||
    (aqi !== undefined && aqi >= 250 && windSpeed !== undefined && windSpeed >= 35)
  ) {
    return {
      label: "Sandstorm",
      icon: Wind,
      gradient: "from-amber-600 via-orange-800 to-stone-950",
      effect: "sandstorm",
    };
  }

  // 2. Thunderstorm / Hailstorm
  if (code === 95) {
    return {
      label: "Thunderstorm",
      icon: CloudLightning,
      gradient: "from-slate-950 via-purple-950 to-slate-900",
      effect: "thunderstorm",
    };
  }
  if (code === 96 || code === 99) {
    return {
      label: "Hailstorm",
      icon: CloudHail,
      gradient: "from-slate-950 via-purple-950 to-slate-900",
      effect: "thunderstorm",
    };
  }

  // 3. Snow
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return {
      label: code === 77 ? "Snow Grains" : code >= 85 ? "Snow Showers" : "Snow",
      icon: CloudSnow,
      gradient: isDay
        ? "from-blue-950 via-slate-900 to-slate-950"
        : "from-slate-950 via-slate-900 to-indigo-950",
      effect: "snow",
    };
  }

  // 4. Rain & Drizzle (Differentiated Day vs Night)
  if ((code >= 51 && code <= 57) || (code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    const isDrizzle = code >= 51 && code <= 57;
    const isShower = code >= 80 && code <= 82;
    return {
      label: isDrizzle ? "Drizzle" : isShower ? "Rain Showers" : "Rain",
      icon: isDrizzle ? CloudDrizzle : CloudRain,
      gradient: isDay
        ? "from-sky-900 via-slate-900 to-slate-950"
        : "from-slate-950 via-indigo-950 to-blue-950",
      effect: isDay ? "day_rain" : "night_rain",
    };
  }

  // 5. Fog
  if (code === 45 || code === 48) {
    return {
      label: "Foggy",
      icon: CloudFog,
      gradient: isDay
        ? "from-slate-800 via-slate-900 to-zinc-950"
        : "from-slate-950 via-zinc-900 to-neutral-900",
      effect: "cloud",
    };
  }

  // 6. Cloud (Partly Cloudy / Overcast)
  if (code === 2) {
    return {
      label: "Partly Cloudy",
      icon: isDay ? CloudSun : CloudMoon,
      gradient: isDay
        ? "from-sky-900 via-slate-900 to-zinc-950"
        : "from-slate-950 via-slate-900 to-zinc-900",
      effect: "cloud",
    };
  }
  if (code === 3) {
    return {
      label: "Overcast",
      icon: Cloud,
      gradient: isDay
        ? "from-slate-800 via-zinc-900 to-neutral-950"
        : "from-zinc-950 via-slate-900 to-neutral-900",
      effect: "cloud",
    };
  }

  // 7. Clear Sky / Mainly Clear (0, 1) -> Sunlight or Chilly Night
  if (code === 0 || code === 1) {
    if (isDay) {
      return {
        label: code === 0 ? "Clear Sky" : "Mainly Clear",
        icon: Sun,
        gradient: "from-amber-600 via-sky-900 to-slate-950",
        effect: "sunlight",
      };
    }
    // Night: Chilly Night when cold (<= 10°C / 50°F) or Starry Night
    const isChilly = temp !== undefined && temp <= 10;
    return {
      label: isChilly ? "Chilly Night" : (code === 0 ? "Clear Night" : "Mainly Clear"),
      icon: isChilly ? ThermometerSnowflake : Moon,
      gradient: isChilly
        ? "from-indigo-950 via-slate-950 to-cyan-950"
        : "from-slate-950 via-indigo-950 to-slate-900",
      effect: "chilly_night",
    };
  }

  // Default fallback
  return {
    label: "Cloudy",
    icon: Cloud,
    gradient: isDay
      ? "from-sky-900 via-slate-900 to-slate-950"
      : "from-slate-950 via-slate-900 to-zinc-900",
    effect: "cloud",
  };
}

function uvCategory(uv: number): string {
  if (uv < 3) return "Low";
  if (uv < 6) return "Moderate";
  if (uv < 8) return "High";
  if (uv < 11) return "Very High";
  return "Extreme";
}

const currentWeather = computed<CurrentWeather | null>(() => {
  const key = getCityKey(currentCity.value);
  return weatherMap.value[key] || null;
});

const currentLoading = computed<boolean>(() => {
  const key = getCityKey(currentCity.value);
  return loadingMap.value[key] ?? false;
});

const currentError = computed<string | null>(() => {
  const key = getCityKey(currentCity.value);
  return errorMap.value[key] ?? null;
});

const activeCondition = computed<ConditionStyle | null>(() => {
  const weather = currentWeather.value;
  if (!weather) return null;
  return conditionFor(
    weather.weatherCode,
    weather.isDay,
    weather.apparentTemperature,
    weather.aqi?.aqi,
    weather.windSpeed
  );
});

watch(
  activeCondition,
  (cond) => {
    if (!cond) return;
    const isDay = cond.effect !== "night_rain" && cond.effect !== "chilly_night";
    syncWeatherTheme(isDay, currentWeather.value?.weatherCode, cond.label);
  },
  { immediate: true }
);

const place = computed(() =>
  [currentCity.value.city, currentCity.value.country].filter(Boolean).join(", ")
);

async function loadCityWeather(city: WeatherCityItem, force = false): Promise<void> {
  if (!city || !Number.isFinite(city.latitude) || !Number.isFinite(city.longitude)) return;
  const key = getCityKey(city);

  aborters.get(key)?.abort();
  const controller = new AbortController();
  aborters.set(key, controller);

  const cached = loadFromCache(city.latitude, city.longitude);
  const now = Date.now();
  const isCacheFresh = cached && now - cached.timestamp < REFRESH_MS;

  if (cached) {
    weatherMap.value[key] = cached.weather;
    errorMap.value[key] = null;
  }

  if (isCacheFresh && !force) {
    loadingMap.value[key] = false;
    return;
  }

  if (!weatherMap.value[key]) {
    loadingMap.value[key] = true;
  }
  errorMap.value[key] = null;

  try {
    const fresh = await fetchCurrentWeather(
      city.latitude,
      city.longitude,
      controller.signal
    );
    weatherMap.value[key] = fresh;
    saveToCache(city.latitude, city.longitude, fresh);
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") return;
    if (!weatherMap.value[key]) {
      errorMap.value[key] = err instanceof Error ? err.message : "Could not load weather.";
    }
  } finally {
    loadingMap.value[key] = false;
  }
}

async function loadAllCities(force = false): Promise<void> {
  const list = citiesList.value;
  if (list.length === 0) return;

  // Hydrate all from cache first for instant rendering
  for (const city of list) {
    const cached = loadFromCache(city.latitude, city.longitude);
    if (cached) {
      weatherMap.value[getCityKey(city)] = cached.weather;
    }
  }

  // Fetch currently active city first
  const activeCity = currentCity.value;
  await loadCityWeather(activeCity, force);

  // Background pre-fetch remaining cities
  for (const city of list) {
    if (getCityKey(city) !== getCityKey(activeCity)) {
      void loadCityWeather(city, force);
    }
  }
}

function restartTimer(): void {
  if (refreshTimer) clearInterval(refreshTimer);
  refreshTimer = setInterval(() => void loadAllCities(true), REFRESH_MS);
}

onMounted(() => {
  void loadAllCities();
  restartTimer();
});

watch(
  () => [currentCity.value.latitude, currentCity.value.longitude] as const,
  () => void loadCityWeather(currentCity.value)
);

watch(
  () => props.config.cities,
  () => {
    if (currentCityIndex.value >= citiesList.value.length) {
      currentCityIndex.value = 0;
    }
    void loadAllCities();
  },
  { deep: true }
);

onBeforeUnmount(() => {
  if (animationTimer) clearTimeout(animationTimer);
  if (wheelCooldownTimer) clearTimeout(wheelCooldownTimer);
  if (refreshTimer) clearInterval(refreshTimer);
  aborters.forEach((controller) => controller.abort());
  aborters.clear();
});
</script>

<template>
  <div
    class="mo-weather-root relative flex h-full w-full flex-col justify-between overflow-hidden text-white shadow-inner transition-colors duration-700 select-none"
    :class="activeCondition ? `bg-gradient-to-br ${activeCondition.gradient}` : 'bg-gradient-to-br from-slate-950 via-zinc-900 to-black'"
    @touchstart.passive="onTouchStart"
    @touchend.passive="onTouchEnd"
    @touchcancel.passive="onTouchCancel"
    @wheel.passive="onWheel"
  >
    <!-- Background Atmospheric Effects Overlay (Pure CSS animations, z-0) -->
    <WeatherEffects v-if="activeCondition" :effect="activeCondition.effect" />

    <div class="relative z-10 flex-1 min-h-0 w-full h-full overflow-hidden">
      <Transition :name="transitionName">
        <div
          :key="currentCityKey"
          class="mo-weather-slide absolute inset-0 flex h-full w-full flex-col justify-between overflow-hidden will-change-transform"
        >
          <!-- Loading State (if no cached weather available for this city) -->
          <div
            v-if="currentLoading && !currentWeather"
            class="mo-weather-loading flex h-full min-h-0 flex-col justify-between animate-pulse overflow-hidden"
          >
            <div class="flex items-center justify-between gap-2 shrink-0">
              <div class="h-3.5 w-28 max-w-[60%] rounded-md bg-white/30" />
              <div class="h-3.5 w-12 rounded-md bg-white/20" />
            </div>
            <div class="my-auto py-2 flex items-center gap-3 min-h-0">
              <div class="mo-weather-icon-skel rounded-2xl bg-white/30 shrink-0" />
              <div class="space-y-1.5 min-w-0">
                <div class="h-9 w-24 rounded-lg bg-white/30" />
                <div class="h-3.5 w-20 rounded-md bg-white/20" />
              </div>
            </div>
            <div class="mo-weather-grid grid grid-cols-3 shrink-0">
              <div v-for="i in 6" :key="i" class="mo-weather-card-skel rounded-xl bg-white/20" />
            </div>
          </div>

          <!-- Error State -->
          <div
            v-else-if="currentError && !currentWeather"
            class="mo-weather-error flex h-full min-h-0 flex-col items-center justify-center p-3 text-center overflow-hidden"
          >
            <CloudFog class="h-10 w-10 text-white/60 mb-1.5 shrink-0" />
            <p class="text-xs font-medium text-white/90 line-clamp-3">{{ currentError }}</p>
            <button
              type="button"
              class="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-white/20 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-white/30"
              @click.stop="loadCityWeather(currentCity, true)"
            >
              <RefreshCw class="h-3.5 w-3.5" />
              Retry
            </button>
          </div>

          <!-- Weather View -->
          <div v-else-if="currentWeather && activeCondition" class="flex h-full min-h-0 w-full flex-col justify-between overflow-hidden">
            <!-- Top Header -->
            <div class="mo-weather-header flex shrink-0 items-center justify-between gap-1.5">
              <div class="flex min-w-0 items-center gap-1 text-white/95 font-medium">
                <MapPin class="h-3.5 w-3.5 shrink-0 text-white/80" />
                <span class="mo-weather-place truncate font-semibold tracking-tight">{{ place }}</span>

                <!-- Multi-city interactive controls and dots -->
                <div v-if="citiesList.length > 1" class="flex items-center gap-0.5 ml-0.5 shrink-0">
                  <button
                    type="button"
                    class="inline-flex items-center justify-center rounded-md p-0.5 bg-white/15 hover:bg-white/25 active:scale-95 transition text-white"
                    aria-label="Previous city"
                    title="Previous city (or swipe right)"
                    @click.stop="prevCity"
                  >
                    <ChevronLeft class="h-3 w-3" />
                  </button>

                  <div class="mo-weather-city-dots flex items-center gap-1 px-0.5">
                    <button
                      v-for="(item, idx) in citiesList"
                      :key="`${item.city}-${idx}`"
                      type="button"
                      class="h-1.5 rounded-full transition-all duration-300 cursor-pointer"
                      :class="idx === currentCityIndex ? 'w-3.5 bg-white shadow-xs' : 'w-1.5 bg-white/40 hover:bg-white/70'"
                      :aria-label="item.city"
                      :title="item.city"
                      @click.stop="goToCityIndex(idx)"
                    />
                  </div>

                  <button
                    type="button"
                    class="inline-flex items-center justify-center rounded-md p-0.5 bg-white/15 hover:bg-white/25 active:scale-95 transition text-white"
                    aria-label="Next city"
                    title="Next city (or swipe left)"
                    @click.stop="nextCity"
                  >
                    <ChevronRight class="h-3 w-3" />
                  </button>
                </div>
              </div>

              <div class="flex items-center gap-1 shrink-0">
                <span class="mo-weather-updated text-[10px] font-medium text-white/70">
                  {{ currentWeather.lastUpdated }}
                </span>
                <button
                  type="button"
                  class="rounded-lg p-1 text-white/80 transition hover:bg-white/20 hover:text-white"
                  aria-label="Refresh weather"
                  title="Refresh weather (auto-refreshes every 30m)"
                  :disabled="currentLoading"
                  @click.stop="loadCityWeather(currentCity, true)"
                >
                  <RefreshCw class="h-3.5 w-3.5" :class="currentLoading && 'animate-spin'" />
                </button>
              </div>
            </div>

            <!-- Main Hero Section -->
            <div class="mo-weather-hero my-auto flex min-h-0 items-center justify-between gap-2">
              <div class="flex min-w-0 items-center gap-2">
                <component
                  :is="activeCondition.icon"
                  class="mo-weather-hero-icon shrink-0 text-white drop-shadow-md"
                />
                <div class="min-w-0">
                  <div class="flex items-baseline gap-1">
                    <span class="mo-weather-temp font-black tracking-tight leading-none drop-shadow-sm">
                      {{ Math.round(currentWeather.temperature) }}°
                    </span>
                  </div>
                  <p class="mo-weather-cond truncate font-semibold text-white/95 drop-shadow-xs">
                    {{ activeCondition.label }}
                  </p>
                </div>
              </div>

              <div class="text-right flex flex-col items-end gap-1 shrink-0">
                <div class="mo-weather-feels inline-flex items-center gap-1 rounded-full bg-white/20 border border-white/25 font-semibold backdrop-blur-xs shadow-xs text-white">
                  <Thermometer class="h-3 w-3 text-white/90 shrink-0" />
                  <span>Feels {{ Math.round(currentWeather.apparentTemperature) }}°</span>
                </div>
                <div class="mo-weather-hilow flex items-center gap-1 font-bold text-white tracking-wide pr-0.5 drop-shadow-xs">
                  <span class="inline-flex items-center gap-0.5 text-white/95">
                    <span class="opacity-75 font-semibold">H:</span>
                    <span>{{ Math.round(currentWeather.highToday) }}°</span>
                  </span>
                  <span class="opacity-40">·</span>
                  <span class="inline-flex items-center gap-0.5 text-white/95">
                    <span class="opacity-75 font-semibold">L:</span>
                    <span>{{ Math.round(currentWeather.lowToday) }}°</span>
                  </span>
                </div>
              </div>
            </div>

            <!-- Rich Metrics Grid (3 columns x 2 rows) -->
            <div class="mo-weather-grid grid shrink-0 grid-cols-3">
              <!-- Wind -->
              <div class="mo-weather-card rounded-xl border border-white/15 bg-white/10 dark:bg-black/20 backdrop-blur-xs flex flex-col justify-between min-w-0">
                <div class="flex items-center justify-between gap-1 text-white/75">
                  <span class="mo-weather-metric-label truncate font-medium uppercase tracking-wider">Wind</span>
                  <Wind class="mo-weather-metric-icon shrink-0" />
                </div>
                <div class="mo-weather-metric-body">
                  <p class="mo-weather-metric-val truncate font-bold leading-tight">{{ Math.round(currentWeather.windSpeed) }} km/h</p>
                  <p class="mo-weather-metric-sub truncate text-white/70">{{ currentWeather.windCardinal }}</p>
                </div>
              </div>

              <!-- Humidity -->
              <div class="mo-weather-card rounded-xl border border-white/15 bg-white/10 dark:bg-black/20 backdrop-blur-xs flex flex-col justify-between min-w-0">
                <div class="flex items-center justify-between gap-1 text-white/75">
                  <span class="mo-weather-metric-label truncate font-medium uppercase tracking-wider">Humidity</span>
                  <Droplets class="mo-weather-metric-icon shrink-0" />
                </div>
                <div class="mo-weather-metric-body">
                  <p class="mo-weather-metric-val truncate font-bold leading-tight">{{ Math.round(currentWeather.humidity) }}%</p>
                  <p class="mo-weather-metric-sub truncate text-white/70">Relative</p>
                </div>
              </div>

              <!-- Rain / Precip -->
              <div class="mo-weather-card rounded-xl border border-white/15 bg-white/10 dark:bg-black/20 backdrop-blur-xs flex flex-col justify-between min-w-0">
                <div class="flex items-center justify-between gap-1 text-white/75">
                  <span class="mo-weather-metric-label truncate font-medium uppercase tracking-wider">Rain</span>
                  <CloudRain class="mo-weather-metric-icon shrink-0" />
                </div>
                <div class="mo-weather-metric-body">
                  <p class="mo-weather-metric-val truncate font-bold leading-tight">{{ currentWeather.precipitationProbability }}%</p>
                  <p class="mo-weather-metric-sub truncate text-white/70">{{ currentWeather.precipitation }} mm</p>
                </div>
              </div>

              <!-- UV Index -->
              <div class="mo-weather-card rounded-xl border border-white/15 bg-white/10 dark:bg-black/20 backdrop-blur-xs flex flex-col justify-between min-w-0">
                <div class="flex items-center justify-between gap-1 text-white/75">
                  <span class="mo-weather-metric-label truncate font-medium uppercase tracking-wider">UV</span>
                  <Sun class="mo-weather-metric-icon shrink-0" />
                </div>
                <div class="mo-weather-metric-body">
                  <p class="mo-weather-metric-val truncate font-bold leading-tight">{{ Math.round(currentWeather.uvIndex) }}</p>
                  <p class="mo-weather-metric-sub truncate text-white/70">{{ uvCategory(currentWeather.uvIndex) }}</p>
                </div>
              </div>

              <!-- AQI (Air Quality Index) -->
              <div class="mo-weather-card rounded-xl border border-white/15 bg-white/10 dark:bg-black/20 backdrop-blur-xs flex flex-col justify-between min-w-0">
                <div class="flex items-center justify-between gap-1 text-white/75">
                  <span class="mo-weather-metric-label truncate font-medium uppercase tracking-wider">AQI</span>
                  <Activity class="mo-weather-metric-icon shrink-0" />
                </div>
                <div class="mo-weather-metric-body">
                  <p class="mo-weather-metric-val truncate font-bold leading-tight">{{ currentWeather.aqi?.aqi ?? "--" }}</p>
                  <p class="mo-weather-metric-sub truncate text-white/70">{{ currentWeather.aqi?.category ?? "AQI" }}</p>
                </div>
              </div>

              <!-- Sunrise / Sunset -->
              <div class="mo-weather-card rounded-xl border border-white/15 bg-white/10 dark:bg-black/20 backdrop-blur-xs flex flex-col justify-between min-w-0">
                <div class="flex items-center justify-between gap-1 text-white/75">
                  <span class="mo-weather-metric-label truncate font-medium uppercase tracking-wider">Sun</span>
                  <Sunrise class="mo-weather-metric-icon shrink-0" />
                </div>
                <div class="mo-weather-metric-body">
                  <p class="mo-weather-metric-val truncate font-bold leading-tight">{{ currentWeather.sunrise }}</p>
                  <p class="mo-weather-metric-sub truncate text-white/70">Set {{ currentWeather.sunset }}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </div>
  </div>
</template>

<style scoped>
.mo-weather-root {
  container: weather / size;
  padding: clamp(0.5rem, 3cqh, 1.25rem) clamp(0.5rem, 3cqw, 1.25rem);
}

.mo-weather-place {
  font-size: clamp(0.7rem, min(3.8cqw, 3.8cqh), 0.85rem);
}

.mo-weather-hero {
  padding-block: clamp(0.125rem, 1.5cqh, 0.5rem);
}

.mo-weather-hero-icon,
.mo-weather-icon-skel {
  width: clamp(2.125rem, min(16cqw, 20cqh), 4rem);
  height: clamp(2.125rem, min(16cqw, 20cqh), 4rem);
}

.mo-weather-temp {
  font-size: clamp(1.85rem, min(15.5cqw, 19cqh), 3.75rem);
}

.mo-weather-cond {
  margin-top: 0.125rem;
  font-size: clamp(0.625rem, min(3.2cqw, 3.5cqh), 0.78rem);
}

.mo-weather-feels {
  padding: clamp(0.15rem, 0.8cqh, 0.25rem) clamp(0.45rem, 2.2cqw, 0.75rem);
  font-size: clamp(0.625rem, min(3cqw, 3.4cqh), 0.75rem);
}

.mo-weather-hilow {
  font-size: clamp(0.65rem, min(3.4cqw, 3.6cqh), 0.85rem);
}

.mo-weather-grid {
  gap: clamp(0.25rem, 1.6cqh, 0.5rem);
  padding-bottom: clamp(0.5rem, 2.5cqh, 0.875rem);
}

.mo-weather-card {
  padding: clamp(0.25rem, 1.8cqh, 0.625rem) clamp(0.35rem, 2cqw, 0.625rem);
  border-radius: clamp(0.5rem, 2.2cqh, 0.75rem);
}

.mo-weather-card-skel {
  height: clamp(2.35rem, 16cqh, 3.75rem);
}

.mo-weather-metric-label {
  font-size: clamp(0.55rem, min(2.6cqw, 2.8cqh), 0.65rem);
}

.mo-weather-metric-icon {
  width: clamp(0.7rem, 3.8cqh, 0.875rem);
  height: clamp(0.7rem, 3.8cqh, 0.875rem);
}

.mo-weather-metric-body {
  margin-top: clamp(0.1rem, 0.8cqh, 0.25rem);
}

.mo-weather-metric-val {
  font-size: clamp(0.68rem, min(3.4cqw, 3.8cqh), 0.875rem);
}

.mo-weather-metric-sub {
  font-size: clamp(0.55rem, min(2.6cqw, 2.8cqh), 0.65rem);
}

@container weather (max-width: 320px) {
  .mo-weather-updated,
  .mo-weather-city-dots {
    display: none;
  }
}

@container weather (max-height: 320px) {
  .mo-weather-metric-sub {
    display: none;
  }
  .mo-weather-card {
    padding: 0.25rem 0.375rem;
  }
}

@container weather (max-height: 255px) {
  .mo-weather-cond {
    display: none;
  }
}

/* High-performance directional horizontal slide transitions */
.h-slide-left-enter-active,
.h-slide-left-leave-active,
.h-slide-right-enter-active,
.h-slide-right-leave-active {
  transition: transform 0.36s cubic-bezier(0.16, 1, 0.3, 1),
              opacity 0.36s cubic-bezier(0.16, 1, 0.3, 1);
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  backface-visibility: hidden;
  will-change: transform, opacity;
}

/* Slide LEFT: next city (swiping left / moving forward) */
.h-slide-left-enter-from {
  transform: translate3d(100%, 0, 0);
  opacity: 0.25;
}
.h-slide-left-leave-to {
  transform: translate3d(-100%, 0, 0);
  opacity: 0.25;
}

/* Slide RIGHT: previous city (swiping right / moving backward) */
.h-slide-right-enter-from {
  transform: translate3d(-100%, 0, 0);
  opacity: 0.25;
}
.h-slide-right-leave-to {
  transform: translate3d(100%, 0, 0);
  opacity: 0.25;
}

/* Respect user accessibility motion preference */
@media (prefers-reduced-motion: reduce) {
  .h-slide-left-enter-active,
  .h-slide-left-leave-active,
  .h-slide-right-enter-active,
  .h-slide-right-leave-active {
    transition: opacity 0.2s ease !important;
    transform: none !important;
  }
}
</style>
