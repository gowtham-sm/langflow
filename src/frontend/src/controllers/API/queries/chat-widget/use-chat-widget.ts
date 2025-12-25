import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "../../api";
import { getBaseUrl } from "@/customization/utils/urls";

interface ChatWidgetRequest {
  message: string;
  session_id?: string;
  model?: string;
}

interface ChatWidgetResponse {
  response: string;
  session_id: string;
}

interface ChatSessionResponse {
  session_id: string;
}

interface ChatHistoryResponse {
  messages: Array<{
    id: string;
    sender: string;
    sender_name: string;
    session_id: string;
    text: string;
    timestamp: string;
  }>;
}

export const useChatWidget = () => {
  return useMutation({
    mutationFn: async (data: ChatWidgetRequest): Promise<ChatWidgetResponse> => {
      const response = await api.post(`${getBaseUrl()}chat/widget`, data);
      return response.data;
    },
  });
};

export const useCreateChatSession = () => {
  return useMutation({
    mutationFn: async (sessionId?: string): Promise<ChatSessionResponse> => {
      const response = await api.post(`${getBaseUrl()}chat/session`, {
        session_id: sessionId,
      });
      return response.data;
    },
  });
};

export const useGetChatHistory = (sessionId: string | null) => {
  return useQuery({
    queryKey: ["chatHistory", sessionId],
    queryFn: async (): Promise<ChatHistoryResponse> => {
      if (!sessionId) {
        return { messages: [] };
      }
      const response = await api.get(
        `${getBaseUrl()}chat/history/${sessionId}`,
      );
      return response.data;
    },
    enabled: !!sessionId,
  });
};

