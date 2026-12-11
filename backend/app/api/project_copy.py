"""Copy a project: a new Draft project with the same setup and plan, kept as an unsaved copy until someone saves it (or discards it).

What is copied: the project's details (customer, dates, rules, effort budget, calendar, plan columns and view, team), its products,
locations, departments, the people with access, and the plan (phases, milestones and tasks with their people and locations).
What is not: actual dates, statuses (every task starts Not Started), revisions, pending items, logs, comments and files.
"""
import uuid
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.audit import row_to_dict, write_audit
from app.core.deps import ensure_project_access, get_db, require
from app.core.master_rules import next_code
from app.models import (
    Project, ProjectDepartment, ProjectLocation, ProjectPhase, ProjectProduct, ProjectWorkspace, User, UserProjectAccess,
    WorkItem, WorkItemAssignee, WorkItemLocation, WorkItemPerson,
)

router = APIRouter()

PROJECT_FIELDS = ("description", "customer_id", "start_date", "target_go_live", "manager_id", "delay_grace_days", "date_rule", "notice_pm_after", "notice_top_after",
                  "effort_budget_md", "hours_per_day", "calendar_id", "primary_location_id", "plan_columns", "plan_layout", "plan_view_id", "team_id")
TASK_FIELDS = ("phase_id", "product_id", "title", "responsible_party", "owner_name", "location_label", "location_id", "delivery_mode", "planned_start", "planned_finish",
               "duration_days", "dependencies_text", "resource_allocation", "remarks", "extra", "sort_order", "kind", "percent_complete", "effort_planned_md", "effort_counts",
               "grace_days", "responsible_user_id", "notification_user_id")


def _source(db: Session, user: User, project_id: uuid.UUID) -> Project:
    p = db.get(Project, project_id)
    if p is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Project not found")
    ensure_project_access(db, user, p.id)
    return p


def _pending(db: Session, user: User, project_id: uuid.UUID) -> Project:
    """An unsaved copy that this person may save or discard: the one who made it, or an Admin."""
    p = _source(db, user, project_id)
    if not p.copy_pending:
        raise HTTPException(status.HTTP_409_CONFLICT, "This project is not an unsaved copy")
    if p.created_by != user.id and not user.is_admin:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only the person who made the copy can save or discard it")
    return p


def copy_project(db: Session, user: User, src: Project) -> Project:
    from app.api.plan import _apply_status

    p = Project(code=next_code(db, Project, "PRJ"), name=f"Copy of {src.name}"[:200], status="DRAFT", created_by=user.id, copy_pending=True, copied_from_id=src.id,
                **{k: getattr(src, k) for k in PROJECT_FIELDS})
    db.add(p)
    db.flush()
    for x in src.products:
        p.products.append(ProjectProduct(project_id=p.id, product_id=x.product_id, go_live_date=x.go_live_date))
    for (lid,) in db.execute(select(ProjectLocation.location_id).where(ProjectLocation.project_id == src.id)):
        db.add(ProjectLocation(project_id=p.id, location_id=lid))
    for (did,) in db.execute(select(ProjectDepartment.department_id).where(ProjectDepartment.project_id == src.id)):
        db.add(ProjectDepartment(project_id=p.id, department_id=did))
    access = {a.user_id: a.access_level for a in db.scalars(select(UserProjectAccess).where(UserProjectAccess.project_id == src.id))}
    if not user.is_global:
        access[user.id] = "full"  # whoever makes the copy can always open it
    for uid, level in access.items():
        db.add(UserProjectAccess(user_id=uid, project_id=p.id, access_level=level))
    db.add(ProjectWorkspace(project_id=p.id))

    phases: dict = {}
    for ph in db.scalars(select(ProjectPhase).where(ProjectPhase.project_id == src.id)):
        n = ProjectPhase(project_id=p.id, name=ph.name, sort_order=ph.sort_order, grace_days=ph.grace_days)
        db.add(n)
        db.flush()
        phases[ph.id] = n.id
    tasks = list(db.scalars(select(WorkItem).where(WorkItem.project_id == src.id, WorkItem.deleted_at.is_(None), WorkItem.archived_at.is_(None)).order_by(WorkItem.sort_order)))
    ids: dict = {}
    for w in tasks:
        n = WorkItem(project_id=p.id, match_key="", **{k: getattr(w, k) for k in TASK_FIELDS})
        n.phase_id = phases.get(w.phase_id)
        _apply_status(db, n, "not_started")
        db.add(n)
        db.flush()
        ids[w.id] = n.id
    for w in tasks:  # sub-tasks keep their parent, now the copied one
        if w.parent_id in ids:
            db.get(WorkItem, ids[w.id]).parent_id = ids[w.parent_id]
    if ids:
        for r in db.scalars(select(WorkItemPerson).where(WorkItemPerson.work_item_id.in_(ids))):
            db.add(WorkItemPerson(work_item_id=ids[r.work_item_id], user_id=r.user_id, kind=r.kind, position=r.position))
        for r in db.scalars(select(WorkItemLocation).where(WorkItemLocation.work_item_id.in_(ids))):
            db.add(WorkItemLocation(work_item_id=ids[r.work_item_id], location_id=r.location_id))
        for r in db.scalars(select(WorkItemAssignee).where(WorkItemAssignee.work_item_id.in_(ids))):
            db.add(WorkItemAssignee(work_item_id=ids[r.work_item_id], user_id=r.user_id, role=r.role))
    db.flush()
    return p


@router.post("/{project_id}/copy", status_code=status.HTTP_201_CREATED)
def make_copy(project_id: uuid.UUID, db: Session = Depends(get_db), user: User = Depends(require("projects:create"))):
    from app.api.projects import _out

    src = _source(db, user, project_id)
    if src.copy_pending:
        raise HTTPException(status.HTTP_409_CONFLICT, "Save this copy before copying it again")
    p = copy_project(db, user, src)
    write_audit(db, user, "create", "project", p.id, after={**row_to_dict(p), "copied_from": str(src.id)})
    db.commit()
    db.refresh(p)
    return _out(db, p, user, brief=True)


class SaveCopy(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=200)


@router.post("/{project_id}/copy/save")
def save_copy(project_id: uuid.UUID, body: SaveCopy, db: Session = Depends(get_db), user: User = Depends(require("projects:create"))):
    """Keep the copy: it becomes an ordinary project, still in Draft."""
    from app.api.projects import _out

    p = _pending(db, user, project_id)
    if body.name:
        p.name = body.name.strip()
    p.copy_pending = False
    p.version += 1
    write_audit(db, user, "update", "project", p.id, after={"copy_saved": True, "name": p.name})
    db.commit()
    db.refresh(p)
    return _out(db, p, user, brief=True)


@router.delete("/{project_id}/copy", status_code=status.HTTP_204_NO_CONTENT)
def discard_copy(project_id: uuid.UUID, db: Session = Depends(get_db), user: User = Depends(require("projects:create"))):
    """Throw an unsaved copy away; nothing else was changed by making it."""
    p = _pending(db, user, project_id)
    write_audit(db, user, "delete", "project", p.id, before={"copy_discarded": True, "code": p.code, "name": p.name})
    db.delete(p)
    db.commit()
