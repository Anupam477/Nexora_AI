"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { getErrorMessage } from "@/lib/errors";

interface UseAsyncDataOptions<T> {
  enabled?: boolean;
  fallbackError?: string;
  includeGenericError?: boolean;
  onSuccess?: (result: T) => void;
}

/**
 * Shared client data-loading hook with initial effect fetch, manual reload/refresh,
 * consistent ApiError formatting, and unmount cancellation protection.
 */
export function useAsyncData<T>(
  fetcher: () => Promise<T>,
  options: UseAsyncDataOptions<T> = {}
) {
  const {
    enabled = true,
    fallbackError = "Failed to load data.",
    includeGenericError = false,
    onSuccess,
  } = options;

  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSuccessRef = useRef(onSuccess);
  useEffect(() => {
    onSuccessRef.current = onSuccess;
  }, [onSuccess]);

  useEffect(() => {
    if (!enabled) return;
    let active = true;

    async function init() {
      try {
        const result = await fetcher();
        if (active) {
          setData(result);
          setError(null);
          onSuccessRef.current?.(result);
        }
      } catch (err) {
        if (active) {
          setError(getErrorMessage(err, fallbackError, includeGenericError));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void init();
    return () => {
      active = false;
    };
  }, [enabled, fetcher, fallbackError, includeGenericError]);

  const reload = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      }
      try {
        const result = await fetcher();
        setData(result);
        setError(null);
        onSuccessRef.current?.(result);
      } catch (err) {
        setError(getErrorMessage(err, fallbackError, includeGenericError));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [fetcher, fallbackError, includeGenericError]
  );

  const retry = useCallback(() => {
    setLoading(true);
    setError(null);
    void reload(false);
  }, [reload]);

  return {
    data,
    setData,
    loading: enabled ? loading : false,
    refreshing,
    error,
    setError,
    reload,
    retry,
  };
}
