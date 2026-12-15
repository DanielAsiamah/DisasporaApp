import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { reconcileHearts, spendHeart, toMillis } from '../lessonEngine/hearts';
import { MAX_HEARTS } from '../theme';
const {
  buildFamilyModeCapabilities,
  resolveFamilyModePreference,
  shouldApplyHeartPenalty,
} = require('../lessonExperience/familyMode.cjs');

const GameContext = createContext(null);
const STORAGE_PREFIX = 'diaspora:hearts:v1:';
const FAMILY_MODE_STORAGE_PREFIX = 'diaspora:family-mode:v1:';

function makeState(hearts, nextHeartAt, updatedAt, now = Date.now()) {
  const reconciled = reconcileHearts({ hearts, nextHeartAt }, now, MAX_HEARTS);
  return {
    hearts: reconciled.hearts,
    nextHeartAt: reconciled.nextHeartAt,
    updatedAt: toMillis(updatedAt) ?? 0,
  };
}

export function GameProvider({
  children,
  userId,
  profileHearts,
  profileNextHeartAt,
  profileHeartsUpdatedAt,
  profileFamilyModeEnabled,
  profileFamilyModeUpdatedAt,
  onHeartsSync,
  onFamilyModeSync,
}) {
  const initialState = makeState(profileHearts ?? MAX_HEARTS, profileNextHeartAt, profileHeartsUpdatedAt);
  const [heartState, setHeartState] = useState(initialState);
  const [now, setNow] = useState(Date.now());
  const [showOutOfHearts, setShowOutOfHearts] = useState(false);
  const [familyPreference, setFamilyPreference] = useState({
    enabled: profileFamilyModeEnabled === true,
    status: 'idle',
  });
  const heartStateRef = useRef(initialState);
  const familyModeSavingRef = useRef(false);
  const storageKey = `${STORAGE_PREFIX}${userId || 'guest'}`;
  const familyModeStorageKey = `${FAMILY_MODE_STORAGE_PREFIX}${userId || 'guest'}`;
  const capabilities = useMemo(() => buildFamilyModeCapabilities({
    familyModeEnabled: familyPreference.enabled,
  }), [familyPreference.enabled]);

  const applyHeartState = useCallback(
    (nextState, { sync = false } = {}) => {
      const normalised = makeState(
        nextState.hearts,
        nextState.nextHeartAt,
        nextState.updatedAt || Date.now()
      );
      heartStateRef.current = normalised;
      setHeartState(normalised);
      AsyncStorage.setItem(storageKey, JSON.stringify(normalised)).catch(() => {});

      if (sync) {
        onHeartsSync?.({
          hearts: normalised.hearts,
          nextHeartAt: normalised.nextHeartAt,
          heartsUpdatedAt: normalised.updatedAt,
        });
      }
    },
    [onHeartsSync, storageKey]
  );

  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      const remoteSource = profileHearts == null
        ? null
        : {
            hearts: profileHearts,
            nextHeartAt: toMillis(profileNextHeartAt),
            updatedAt: toMillis(profileHeartsUpdatedAt) ?? 0,
          };
      let cachedSource = null;

      try {
        const raw = await AsyncStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          cachedSource = {
            hearts: parsed.hearts,
            nextHeartAt: toMillis(parsed.nextHeartAt),
            updatedAt: toMillis(parsed.updatedAt) ?? 0,
          };
        }
      } catch {
        cachedSource = null;
      }

      if (cancelled) return;
      const cacheIsNewer = Boolean(
        cachedSource && (!remoteSource || cachedSource.updatedAt > remoteSource.updatedAt)
      );
      const chosenSource = cacheIsNewer ? cachedSource : remoteSource;
      if (chosenSource) {
        const chosen = makeState(
          chosenSource.hearts,
          chosenSource.nextHeartAt,
          chosenSource.updatedAt
        );
        const recoveredWhileAway =
          chosen.hearts !== Number(chosenSource.hearts) ||
          chosen.nextHeartAt !== chosenSource.nextHeartAt;
        applyHeartState({
          ...chosen,
          updatedAt: recoveredWhileAway ? Date.now() : chosen.updatedAt,
        }, {
          sync: Boolean(userId && (cacheIsNewer || recoveredWhileAway)),
        });
      }
    }

    hydrate();
    return () => {
      cancelled = true;
    };
  }, [
    applyHeartState,
    profileHearts,
    profileHeartsUpdatedAt,
    profileNextHeartAt,
    storageKey,
    userId,
  ]);

  useEffect(() => {
    let cancelled = false;

    async function hydrateFamilyMode() {
      let localPreference = null;
      try {
        const raw = await AsyncStorage.getItem(familyModeStorageKey);
        localPreference = raw ? JSON.parse(raw) : null;
      } catch {
        localPreference = null;
      }
      if (cancelled) return;
      setFamilyPreference({
        enabled: resolveFamilyModePreference({
          localPreference,
          profile: {
            familyModeEnabled: profileFamilyModeEnabled,
            familyModeUpdatedAt: profileFamilyModeUpdatedAt,
          },
        }),
        status: 'idle',
      });
    }

    hydrateFamilyMode();
    return () => { cancelled = true; };
  }, [familyModeStorageKey, profileFamilyModeEnabled, profileFamilyModeUpdatedAt]);

  const reconcileNow = useCallback(() => {
    const current = heartStateRef.current;
    const currentTime = Date.now();
    const reconciled = reconcileHearts(current, currentTime, MAX_HEARTS);
    setNow(currentTime);

    if (
      reconciled.hearts !== current.hearts ||
      reconciled.nextHeartAt !== current.nextHeartAt
    ) {
      applyHeartState({ ...reconciled, updatedAt: currentTime }, { sync: true });
      if (reconciled.hearts > 0) setShowOutOfHearts(false);
    }
  }, [applyHeartState]);

  useEffect(() => {
    const interval = setInterval(reconcileNow, 1000);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') reconcileNow();
    });

    return () => {
      clearInterval(interval);
      subscription.remove();
    };
  }, [reconcileNow]);

  const loseHeart = useCallback(() => {
    if (!shouldApplyHeartPenalty(capabilities)) return;
    const currentTime = Date.now();
    const next = spendHeart(heartStateRef.current, currentTime, MAX_HEARTS);
    applyHeartState({ ...next, updatedAt: currentTime }, { sync: true });
    if (next.hearts === 0) setShowOutOfHearts(true);
  }, [applyHeartState, capabilities]);

  const refillHearts = useCallback(() => {
    applyHeartState(
      { hearts: MAX_HEARTS, nextHeartAt: null, updatedAt: Date.now() },
      { sync: true }
    );
    setShowOutOfHearts(false);
  }, [applyHeartState]);

  const closeOutOfHearts = useCallback(() => setShowOutOfHearts(false), []);

  const setFamilyModeEnabled = useCallback(async (enabled) => {
    if (familyModeSavingRef.current || typeof enabled !== 'boolean') return;
    familyModeSavingRef.current = true;
    const localPreference = { enabled, updatedAt: Date.now() };
    setFamilyPreference({ enabled, status: 'saving' });
    setShowOutOfHearts(false);
    await AsyncStorage.setItem(familyModeStorageKey, JSON.stringify(localPreference)).catch(() => {});
    try {
      await onFamilyModeSync?.({
        familyModeEnabled: enabled,
        familyModeUpdatedAt: localPreference.updatedAt,
      });
      setFamilyPreference({ enabled, status: 'saved' });
    } catch {
      setFamilyPreference({ enabled, status: 'error' });
    } finally {
      familyModeSavingRef.current = false;
    }
  }, [familyModeStorageKey, onFamilyModeSync]);

  useEffect(() => {
    if (!capabilities.familyModeEnabled) return;
    const current = heartStateRef.current;
    if (current.hearts < MAX_HEARTS || current.nextHeartAt !== null) {
      applyHeartState(
        { hearts: MAX_HEARTS, nextHeartAt: null, updatedAt: Date.now() },
        { sync: true }
      );
    }
    setShowOutOfHearts(false);
  }, [applyHeartState, capabilities.familyModeEnabled]);

  const countdown = reconcileHearts(heartState, now, MAX_HEARTS);

  const value = useMemo(
    () => ({
      capabilities,
      familyPreference: {
        ...familyPreference,
        setEnabled: setFamilyModeEnabled,
      },
      hearts: capabilities.familyModeEnabled ? MAX_HEARTS : heartState.hearts,
      maxHearts: MAX_HEARTS,
      hasHearts: capabilities.familyModeEnabled || heartState.hearts > 0,
      timeUntilNextHeartMs: capabilities.familyModeEnabled ? 0 : countdown.timeUntilNextHeartMs,
      showOutOfHearts: capabilities.familyModeEnabled ? false : showOutOfHearts,
      loseHeart,
      refillHearts,
      closeOutOfHearts,
    }),
    [
      capabilities,
      closeOutOfHearts,
      countdown.timeUntilNextHeartMs,
      familyPreference,
      heartState.hearts,
      loseHeart,
      refillHearts,
      setFamilyModeEnabled,
      showOutOfHearts,
    ]
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame() {
  const context = useContext(GameContext);
  if (!context) {
    throw new Error('useGame must be used within GameProvider');
  }
  return context;
}
