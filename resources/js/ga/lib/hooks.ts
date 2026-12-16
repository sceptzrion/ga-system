import { useEffect, useState } from 'react';
import { isoOf } from './time';

export function useMediaQuery(query: string) {
    const [match, setMatch] = useState(() => window.matchMedia(query).matches);
    useEffect(() => {
        const mq = window.matchMedia(query);
        const onChange = () => setMatch(mq.matches);
        onChange();
        mq.addEventListener('change', onChange);
        return () => mq.removeEventListener('change', onChange);
    }, [query]);
    return match;
}

/** Weekly table with side panel needs room; below this width the phone layout is used. */
export const useIsDesktop = () => useMediaQuery('(min-width: 1180px)');

export interface Now {
    ts: number;
    date: string;
    min: number;
}

export function useNow(): Now {
    const [ts, setTs] = useState(() => Date.now());
    useEffect(() => {
        const id = window.setInterval(() => setTs(Date.now()), 30_000);
        return () => window.clearInterval(id);
    }, []);
    const d = new Date(ts);
    return { ts, date: isoOf(d), min: d.getHours() * 60 + d.getMinutes() };
}

export function useEscape(handler: () => void, active = true) {
    useEffect(() => {
        if (!active) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') handler();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [handler, active]);
}
