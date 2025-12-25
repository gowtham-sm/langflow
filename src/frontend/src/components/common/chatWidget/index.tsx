import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/utils/utils";
import {
  useChatWidget,
  useCreateChatSession,
  useGetChatHistory,
} from "@/controllers/API/queries/chat-widget/use-chat-widget";
import ForwardedIconComponent from "@/components/common/genericIconComponent";

interface ChatMessage {
  id: string;
  sender: string;
  sender_name: string;
  text: string;
  timestamp: string;
}

interface ChatWidgetProps {
  className?: string;
}

export default function ChatWidget({ className }: ChatWidgetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatWidgetRef = useRef<HTMLDivElement>(null);

  const { mutate: sendMessage, isPending: isSending } = useChatWidget();
  const { mutate: createSession } = useCreateChatSession();
  const { data: historyData } = useGetChatHistory(sessionId);

  // Debug: Log when component renders
  useEffect(() => {
    console.log("ChatWidget component mounted");
  }, []);

  // Initialize session on mount
  useEffect(() => {
    if (!sessionId) {
      createSession(undefined, {
        onSuccess: (data) => {
          setSessionId(data.session_id);
        },
        onError: (error) => {
          console.error("Error creating chat session:", error);
        },
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update messages when history is loaded
  useEffect(() => {
    if (historyData?.messages) {
      setMessages(historyData.messages);
    }
  }, [historyData]);

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  // Close widget when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        chatWidgetRef.current &&
        !chatWidgetRef.current.contains(event.target as Node) &&
        isOpen
      ) {
        // Don't close if clicking the toggle button
        const target = event.target as HTMLElement;
        if (!target.closest(".chat-widget-toggle")) {
          setIsOpen(false);
        }
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const handleSendMessage = () => {
    if (!inputMessage.trim() || !sessionId || isSending) return;

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: "user",
      sender_name: "User",
      text: inputMessage,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputMessage("");
    setIsTyping(true);

    sendMessage(
      {
        message: inputMessage,
        session_id: sessionId,
        model: "gpt-4o", // Using gpt-4o as GPT-5.2 doesn't exist yet
      },
      {
        onSuccess: (data) => {
          const aiMessage: ChatMessage = {
            id: `ai-${Date.now()}`,
            sender: "assistant",
            sender_name: "Assistant",
            text: data.response,
            timestamp: new Date().toISOString(),
          };
          setMessages((prev) => [...prev, aiMessage]);
          setIsTyping(false);
        },
        onError: (error) => {
          console.error("Error sending message:", error);
          setIsTyping(false);
          // Show error message
          const errorMessage: ChatMessage = {
            id: `error-${Date.now()}`,
            sender: "assistant",
            sender_name: "Assistant",
            text: "Sorry, I encountered an error. Please try again.",
            timestamp: new Date().toISOString(),
          };
          setMessages((prev) => [...prev, errorMessage]);
        },
      },
    );
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <div className={cn("fixed bottom-4 right-4 z-[9999]", className)} ref={chatWidgetRef}>
      {isOpen ? (
        <div className="flex h-[600px] w-[400px] flex-col rounded-lg border border-border bg-background shadow-lg">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-border bg-muted p-4">
            <h3 className="text-lg font-semibold">Chat Assistant</h3>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsOpen(false)}
              className="h-8 w-8"
            >
              <ForwardedIconComponent name="XMark" className="h-4 w-4" />
            </Button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4">
            {messages.length === 0 && !isTyping && (
              <div className="flex h-full items-center justify-center text-muted-foreground">
                <div className="text-center">
                  <p className="mb-2">Start a conversation</p>
                  <p className="text-sm">Ask me anything!</p>
                </div>
              </div>
            )}
            <div className="space-y-4">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={cn(
                    "flex",
                    message.sender === "user" ? "justify-end" : "justify-start",
                  )}
                >
                  <div
                    className={cn(
                      "max-w-[80%] rounded-lg px-4 py-2",
                      message.sender === "user"
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-foreground",
                    )}
                  >
                    <p className="text-sm whitespace-pre-wrap">{message.text}</p>
                    <p className="mt-1 text-xs opacity-70">
                      {new Date(message.timestamp).toLocaleTimeString()}
                    </p>
                  </div>
                </div>
              ))}
              {isTyping && (
                <div className="flex justify-start">
                  <div className="rounded-lg bg-muted px-4 py-2">
                    <div className="flex space-x-1">
                      <div className="h-2 w-2 animate-bounce rounded-full bg-foreground [animation-delay:-0.3s]"></div>
                      <div className="h-2 w-2 animate-bounce rounded-full bg-foreground [animation-delay:-0.15s]"></div>
                      <div className="h-2 w-2 animate-bounce rounded-full bg-foreground"></div>
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          </div>

          {/* Input */}
          <div className="border-t border-border p-4">
            <div className="flex gap-2">
              <Textarea
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Type your message..."
                className="min-h-[60px] resize-none"
                disabled={isSending || !sessionId}
              />
              <Button
                onClick={handleSendMessage}
                disabled={!inputMessage.trim() || isSending || !sessionId}
                className="self-end"
              >
                {isSending ? (
                  <ForwardedIconComponent
                    name="Loader2"
                    className="h-4 w-4 animate-spin"
                  />
                ) : (
                  <ForwardedIconComponent name="PaperPlane" className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <Button
          className="chat-widget-toggle h-14 w-14 rounded-full shadow-lg bg-primary hover:bg-primary-hover"
          onClick={() => setIsOpen(true)}
          size="icon"
          style={{ position: "fixed", bottom: "16px", right: "16px", zIndex: 9999 }}
        >
          <ForwardedIconComponent name="MessageSquare" className="h-6 w-6" />
        </Button>
      )}
    </div>
  );
}

