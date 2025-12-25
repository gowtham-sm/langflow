"""Chat Widget API endpoints for embedded chat functionality."""

from __future__ import annotations

import os
from uuid import uuid4

from fastapi import APIRouter, HTTPException, status
from langchain_core.messages import HumanMessage
from langchain_openai import ChatOpenAI
from pydantic import BaseModel, Field

router = APIRouter(prefix="/chat", tags=["Chat Widget"])


class ChatWidgetRequest(BaseModel):
    """Request schema for chat widget endpoint."""

    message: str = Field(..., description="The user's message")
    session_id: str | None = Field(None, description="Optional session ID for conversation continuity")
    model: str = Field(default="gpt-4o", description="OpenAI model to use")


class ChatWidgetResponse(BaseModel):
    """Response schema for chat widget endpoint."""

    response: str = Field(..., description="The AI's response")
    session_id: str = Field(..., description="The session ID for this conversation")


class ChatSessionCreate(BaseModel):
    """Schema for creating a new chat session."""

    session_id: str | None = Field(None, description="Optional custom session ID")


class ChatSessionResponse(BaseModel):
    """Response schema for chat session creation."""

    session_id: str = Field(..., description="The session ID")


class ChatHistoryResponse(BaseModel):
    """Response schema for chat history."""

    messages: list[dict] = Field(default_factory=list, description="List of messages in the session")


def get_openai_api_key() -> str:
    """Get OpenAI API key from environment variable."""
    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key:
        # Don't raise HTTPException here - it triggers session scope issues
        # Instead, return None and handle it in the endpoint
        return None
    return api_key


@router.post("/widget", response_model=ChatWidgetResponse)
async def chat_widget(
    request: ChatWidgetRequest,
) -> ChatWidgetResponse:
    """Handle chat widget messages and return GPT-4o responses.
    
    This endpoint:
    1. Accepts a user message
    2. Calls OpenAI API with the message
    3. Returns the AI response
    """
    try:
        # Get OpenAI API key
        api_key = get_openai_api_key()
        
        if not api_key:
            # Return error response directly without raising HTTPException to avoid session scope issues
            return ChatWidgetResponse(
                response="Error: OPENAI_API_KEY environment variable is not set. Please set it in your environment or .env file.",
                session_id=request.session_id or str(uuid4()),
            )
        
        # Generate or use provided session_id
        session_id = request.session_id or str(uuid4())
        
        # Initialize OpenAI model
        model_name = request.model if request.model else "gpt-4o"
        
        llm = ChatOpenAI(
            model=model_name,
            api_key=api_key,
            temperature=0.7,
        )
        
        # Build message for OpenAI
        messages = [HumanMessage(content=request.message)]
        
        # Get response from OpenAI
        response = await llm.ainvoke(messages)
        response_text = response.content if hasattr(response, "content") else str(response)
        
        # Ensure response_text is a string
        if not isinstance(response_text, str):
            response_text = str(response_text)
        
        # Return response - no database operations
        return ChatWidgetResponse(
            response=response_text,
            session_id=session_id,
        )
    except HTTPException:
        raise
    except Exception as exc:
        import traceback
        error_trace = traceback.format_exc()
        print(f"ERROR in chat widget endpoint: {exc}\n{error_trace}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error processing chat message: {str(exc)}",
        ) from exc


@router.post("/session", response_model=ChatSessionResponse)
async def create_chat_session(
    request: ChatSessionCreate,
) -> ChatSessionResponse:
    """Create a new chat session.
    
    Returns a session_id that can be used for subsequent chat messages.
    """
    session_id = request.session_id or str(uuid4())
    return ChatSessionResponse(session_id=session_id)


@router.get("/history/{session_id}", response_model=ChatHistoryResponse)
async def get_chat_history_endpoint(
    session_id: str,
) -> ChatHistoryResponse:
    """Get chat history for a specific session.
    
    Returns all messages in the conversation ordered by timestamp.
    Note: History is temporarily disabled - returns empty list.
    """
    # Temporarily disabled - returns empty history
    return ChatHistoryResponse(messages=[])
