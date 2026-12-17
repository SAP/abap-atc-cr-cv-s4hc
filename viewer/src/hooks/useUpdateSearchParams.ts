import { useCallback } from "react";
import { useNavigate } from "react-router-dom";

export type SearchParamsUpdater = (update: (params: URLSearchParams) => void) => void;

// Always starts from the live URL, so several updates in the same render cycle
// don't overwrite each other with stale copies of the search params.
export function useUpdateSearchParams(): SearchParamsUpdater {
    const navigate = useNavigate();

    return useCallback((update: (params: URLSearchParams) => void) => {
        const current = new URLSearchParams(window.location.search);
        const next = new URLSearchParams(current);
        update(next);

        if (next.toString() !== current.toString()) {
            const search = next.toString();
            navigate({ search: search ? `?${search}` : "" }, { replace: true });
        }
    }, [navigate]);
}
