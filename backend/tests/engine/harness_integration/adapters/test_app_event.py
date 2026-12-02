"""AC2 cover: the 8 AppEvent models dump to legacy-compatible dicts."""

from __future__ import annotations

import pytest
from app.engine.harness_integration.adapters.app_event import (
    ErrorEvent,
    TextDeltaEvent,
    TextEvent,
    ThinkingDeltaEvent,
    ThinkingEvent,
    ToolCallEvent,
    ToolCallStartEvent,
    ToolResultEvent,
)
from pydantic import ValidationError


def test_thinking_delta_dump() -> None:
    assert ThinkingDeltaEvent(content="x").model_dump() == {
        "type": "thinking_delta",
        "content": "x",
    }


def test_thinking_dump() -> None:
    assert ThinkingEvent(content="x").model_dump() == {"type": "thinking", "content": "x"}


def test_text_delta_dump() -> None:
    assert TextDeltaEvent(content="x").model_dump() == {
        "type": "text_delta",
        "content": "x",
    }


def test_text_dump() -> None:
    assert TextEvent(content="x").model_dump() == {
        "type": "text",
        "content": "x",
        "final": False,  # 缺省非终答；无工具调用→END 的文本才 final=True
    }
    assert TextEvent(content="x", final=True).model_dump()["final"] is True


def test_tool_call_start_dump() -> None:
    assert ToolCallStartEvent().model_dump() == {"type": "tool_call_start", "tool_name": ""}


def test_tool_call_dump() -> None:
    assert ToolCallEvent(tool_name="bash", args={"q": 1}, id="c1").model_dump() == {
        "type": "tool_call",
        "tool_name": "bash",
        "args": {"q": 1},
        "id": "c1",
    }


def test_tool_result_dump() -> None:
    # status defaults to "success"; tool_call_id defaults to "" (backward compat);
    # duration_ms defaults to 0 (旧数据无计时).
    assert ToolResultEvent(tool_name="bash", content="ok").model_dump() == {
        "type": "tool_result",
        "tool_name": "bash",
        "content": "ok",
        "status": "success",
        "tool_call_id": "",
        "duration_ms": 0,
    }
    # error status is settable for failed tool invocations
    assert ToolResultEvent(
        tool_name="bash", content="boom", status="error"
    ).model_dump() == {
        "type": "tool_result",
        "tool_name": "bash",
        "content": "boom",
        "status": "error",
        "tool_call_id": "",
        "duration_ms": 0,
    }
    # duration_ms 可设置——过程卡步骤行「执行命令 git status  0.4s」的数据源
    assert ToolResultEvent(tool_name="bash", content="ok", duration_ms=412).model_dump()[
        "duration_ms"
    ] == 412


def test_error_dump_source_values() -> None:
    assert ErrorEvent(message="boom", source="llm").model_dump() == {
        "type": "error",
        "message": "boom",
        "source": "llm",
        "code": "",  # 稳定错误码缺省为空（P0-3）
    }
    assert ErrorEvent(message="boom", source="tool").source == "tool"
    # LLM 来源可携带稳定机器码，前端/渠道按 code 决策
    assert ErrorEvent(message="boom", source="llm", code="LLM_TIMEOUT").code == "LLM_TIMEOUT"


def test_error_rejects_invalid_source() -> None:
    with pytest.raises(ValidationError):
        ErrorEvent(message="boom", source="network")  # type: ignore[arg-type]


def test_extra_fields_rejected() -> None:
    """extra='forbid' keeps the schema tight against drift."""
    with pytest.raises(ValidationError):
        TextEvent(content="x", surprise=True)  # type: ignore[call-arg]


def test_interrupt_plan_kind_dump() -> None:
    """propose_plan 的 interrupt → kind=plan + 计划全文（计划审批卡）。"""
    from app.engine.harness_integration.adapters.app_event import InterruptEvent

    evt = InterruptEvent(kind="plan", plan="# 目标\n修复测试")
    dumped = evt.model_dump()
    assert dumped["type"] == "interrupt"
    assert dumped["kind"] == "plan"
    assert dumped["plan"].startswith("# 目标")
