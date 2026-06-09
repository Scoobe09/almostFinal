import { createContext, useContext, useEffect, useMemo, useState } from "react";
import axiosInstance from "@/api/axios";
import {
    extractRoleFromToken,
    getProfile,
    getStoredAccessToken,
    getStoredRefreshToken,
    login as loginRequest,
    logout as logoutRequest,
    refreshAccessToken,
    register as registerRequest,
    resetSessionHeader,
    restoreSessionHeader,
    sendOtp as sendOtpRequest,
    verifyOtp as verifyOtpRequest,
} from "./authApi";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [role, setRole] = useState(null);
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [isLoading, setIsLoading] = useState(true);

    function clearSessionState() {
        setUser(null);
        setRole(null);
        setIsAuthenticated(false);
        resetSessionHeader();
    }

    function applySessionState(profile, accessToken = getStoredAccessToken()) {
        setUser(profile);
        setRole(extractRoleFromToken(accessToken) || null);
        setIsAuthenticated(true);
    }

    useEffect(() => {
        const interceptorId = axiosInstance.interceptors.response.use(
            (response) => response,
            async (error) => {
                const originalRequest = error?.config;

                if (!originalRequest || error?.response?.status !== 401 || originalRequest._retry || originalRequest.skipAuthRefresh) {
                    return Promise.reject(error);
                }

                if (!getStoredRefreshToken()) {
                    clearSessionState();
                    return Promise.reject(error);
                }

                originalRequest._retry = true;

                try {
                    const refreshPayload = await refreshAccessToken();
                    setRole(extractRoleFromToken(refreshPayload?.accessToken || getStoredAccessToken()) || null);
                    return axiosInstance(originalRequest);
                } catch (refreshError) {
                    clearSessionState();
                    return Promise.reject(refreshError);
                }
            },
        );

        return () => {
            axiosInstance.interceptors.response.eject(interceptorId);
        };
    }, []);

    useEffect(() => {
        let isMounted = true;
        restoreSessionHeader();

        async function bootstrapAuth() {
            setIsLoading(true);

            try {
                if (!getStoredAccessToken() && getStoredRefreshToken()) {
                    const refreshPayload = await refreshAccessToken();

                    if (isMounted) {
                        setRole(extractRoleFromToken(refreshPayload?.accessToken || getStoredAccessToken()) || null);
                    }
                }

                const profile = await getProfile();

                if (isMounted) {
                    applySessionState(profile);
                }
            } catch {
                if (getStoredRefreshToken()) {
                    try {
                        const refreshPayload = await refreshAccessToken();
                        const profile = await getProfile();

                        if (isMounted) {
                            applySessionState(profile, refreshPayload?.accessToken || getStoredAccessToken());
                        }
                        return;
                    } catch {
                        // fall through to clear stale session
                    }
                }

                if (isMounted) {
                    clearSessionState();
                }
            } finally {
                if (isMounted) {
                    setIsLoading(false);
                }
            }
        }

        bootstrapAuth();

        return () => {
            isMounted = false;
        };
    }, []);

    async function login(credentials) {
        const authPayload = await loginRequest(credentials);
        const profile = await getProfile();

        applySessionState(profile, authPayload?.accessToken || getStoredAccessToken());

        return {
            authPayload,
            profile,
        };
    }

    async function register(payload) {
        return registerRequest(payload);
    }

    async function logout() {
        try {
            await logoutRequest();
        } finally {
            clearSessionState();
        }
    }

    async function refreshProfile() {
        const profile = await getProfile();
        applySessionState(profile);
        return profile;
    }

    async function sendVerificationOtp() {
        await sendOtpRequest();
    }

    async function verifyEmailOtp(otp) {
        await verifyOtpRequest(otp);
        return refreshProfile();
    }

    const value = useMemo(
        () => ({
            user,
            role,
            isAuthenticated,
            isLoading,
            login,
            register,
            logout,
            refreshProfile,
            sendVerificationOtp,
            verifyEmailOtp,
        }),
        [isAuthenticated, isLoading, role, user],
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error("Хук useAuth должен использоваться внутри AuthProvider.");
    }

    return context;
}
