from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime


@dataclass(frozen=True)
class ContestProblem:
    problem_id: str
    index: str


@dataclass(frozen=True)
class ContestInfo:
    contest_id: str
    name: str
    start: datetime | None
    end: datetime | None
    url: str
    problems: tuple[ContestProblem, ...]


@dataclass(frozen=True)
class ProblemInfo:
    problem_id: str
    index: str
    name: str
    score: int


@dataclass(frozen=True)
class AcceptedSubmission:
    submission_id: int
    username: str
    problem_id: str
    epoch_second: int
