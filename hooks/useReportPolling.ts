import { useEffect, useRef, useCallback } from 'react';
import { useLocalStorage } from './useLocalStorage';

export function useReportPolling(
  onNewReport: () => void,
  intervalMs = 60000
) {
  const [lastSeenId, setLastSeenId] = useLocalStorage<number>('lastSeenReportId', 0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const permissionAsked = useRef(false);

  const requestNotificationPermission = useCallback(() => {
    if (permissionAsked.current) return;
    permissionAsked.current = true;
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  const checkForNewReport = useCallback(async () => {
    try {
      const res = await fetch('/api/reports/latest');
      const latest = await res.json();
      if (latest && latest.id > lastSeenId) {
        setLastSeenId(latest.id);
        onNewReport();

        // Send browser notification
        if ('Notification' in window && Notification.permission === 'granted') {
          const typeLabel = latest.type === 'pre-market' ? '개장 전 브리핑' : '폐장 후 정리';
          new Notification('Finance Pulse AI', {
            body: `새로운 ${typeLabel} 리포트가 생성되었습니다.`,
          });
        }
      }
    } catch {
      // silently ignore polling errors
    }
  }, [lastSeenId, setLastSeenId, onNewReport]);

  useEffect(() => {
    requestNotificationPermission();
    checkForNewReport();

    intervalRef.current = setInterval(checkForNewReport, intervalMs);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [checkForNewReport, intervalMs, requestNotificationPermission]);

  return { lastSeenId };
}
