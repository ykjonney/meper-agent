"""Tests for run_workflow_task Celery task — generic workflow execution.

Verifies that the task correctly delegates to WorkflowEngine.run_and_persist
and handles success/failure. Follows the project pattern of awaiting the
internal async function directly with mocked dependencies.
"""
from unittest.mock import AsyncMock, MagicMock, patch


class TestRunWorkflowTask:
    """Tests for run_workflow_task."""

    @patch("app.services.task_service.TaskService.get_task", new=AsyncMock(return_value={"_id": "task_xxx"}))
    @patch("app.workers.tasks.workflow_execution.WorkflowEngine")
    async def test_run_success(self, mock_engine_class: MagicMock) -> None:
        """Should run the engine and return success."""
        mock_engine = MagicMock()
        mock_engine.run_and_persist = AsyncMock(return_value={"key": "value"})
        mock_engine_class.return_value = mock_engine

        from app.workers.tasks.workflow_execution import _run_async

        result = await _run_async("task_xxx")

        assert result["status"] == "success"
        assert result["task_id"] == "task_xxx"
        mock_engine.run_and_persist.assert_awaited_once_with("task_xxx")

    @patch("app.services.task_service.TaskService.get_task", new=AsyncMock(return_value={"_id": "task_missing"}))
    @patch("app.workers.tasks.workflow_execution.WorkflowEngine")
    async def test_run_task_not_found(self, mock_engine_class: MagicMock) -> None:
        """Engine returns empty dict when task/workflow not found — should
        surface as 'skipped', not misleadingly 'success'."""
        mock_engine = MagicMock()
        mock_engine.run_and_persist = AsyncMock(return_value={})
        mock_engine_class.return_value = mock_engine

        from app.workers.tasks.workflow_execution import _run_async

        result = await _run_async("task_missing")

        assert result["status"] == "skipped"
        assert result["task_id"] == "task_missing"

    @patch("app.services.task_service.TaskService.get_task", new=AsyncMock(return_value={"_id": "task_fail"}))
    @patch("app.workers.tasks.workflow_execution.WorkflowEngine")
    async def test_run_engine_raises(self, mock_engine_class: MagicMock) -> None:
        """Should return error if engine raises (engine usually handles its
        own FAILED transition, but this guards the outer boundary)."""
        mock_engine = MagicMock()
        mock_engine.run_and_persist = AsyncMock(side_effect=RuntimeError("boom"))
        mock_engine_class.return_value = mock_engine

        from app.workers.tasks.workflow_execution import _run_async

        result = await _run_async("task_fail")

        assert result["status"] == "error"
        assert result["task_id"] == "task_fail"
        assert "boom" in result["message"]


class TestTaskServiceDispatch:
    """Verify TaskService._start/resume dispatch to Celery, not asyncio."""

    @patch("app.workers.tasks.workflow_execution.run_workflow_task")
    def test_start_dispatches_celery(self, mock_celery_task: MagicMock) -> None:
        """_start_workflow_execution should call run_workflow_task.delay."""
        from app.services.task_service import TaskService

        TaskService._start_workflow_execution("task_123")

        mock_celery_task.delay.assert_called_once_with("task_123")

    @patch("app.workers.tasks.workflow_execution.run_workflow_task")
    async def test_resume_dispatches_celery(self, mock_celery_task: MagicMock) -> None:
        """legacy 任务（无 waiting_input Execution）→ resume 回退 Celery 直投。

        E6 复审 P1-3 后 resume 优先走 Execution Dispatcher；本用例验证无
        Execution 的 legacy Task 仍走原路径。
        """
        from app.services.task_service import TaskService

        class _EmptyColl:
            async def find_one(self, *a, **k):  # noqa: ARG002
                return None

        class _EmptyDB:
            def __getitem__(self, name):  # noqa: ARG002
                return _EmptyColl()

        import app.db.mongodb as mongodb_mod

        with patch.object(mongodb_mod, "get_database", lambda: _EmptyDB()):
            await TaskService.resume_task_execution("task_456")

        mock_celery_task.delay.assert_called_once_with("task_456")
