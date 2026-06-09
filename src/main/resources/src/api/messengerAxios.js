import axios from "axios";
import {
    getStoredAccessToken,
    getStoredRefreshToken,
    refreshAccessToken,
    resetSessionHeader,
} from "@/features/auth/authApi";

const messengerBaseUrl = import.meta.env.VITE_MESSENGER_API_BASE_URL || "/api";

const messengerAxios = axios.create({
    baseURL: messengerBaseUrl,
    withCredentials: true,
    headers: {
        "Content-Type": "application/json",
    },
});

messengerAxios.interceptors.request.use((config) => {
    const token = getStoredAccessToken();

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
});

messengerAxios.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error?.config;

        if (!originalRequest || error?.response?.status !== 401 || originalRequest._retry) {
            return Promise.reject(error);
        }

        if (!getStoredRefreshToken()) {
            resetSessionHeader();
            return Promise.reject(error);
        }

        originalRequest._retry = true;

        try {
            await refreshAccessToken();
            const token = getStoredAccessToken();

            if (token) {
                originalRequest.headers.Authorization = `Bearer ${token}`;
            }

            return messengerAxios(originalRequest);
        } catch (refreshError) {
            resetSessionHeader();
            return Promise.reject(refreshError);
        }
    },
);

export default messengerAxios;
