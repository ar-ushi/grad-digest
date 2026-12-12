from datetime import date
from typing import Literal, Optional
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field, HttpUrl, model_validator


class EducationEntry(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: Optional[UUID] = None
    degree_level: Optional[str] = None
    degree_title: Optional[str] = None
    subject: Optional[str] = None
    institution: Optional[str] = None
    country: Optional[str] = None
    status: Optional[Literal["completed", "in_progress", "discontinued"]] = None
    graduation_date: Optional[date] = None
    expected_graduation_date: Optional[date] = None
    instruction_language: Optional[str] = None
    grade_value: Optional[str] = None
    grade_scale: Optional[str] = None
    notes: Optional[str] = None


class WorkEntry(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: Optional[UUID] = None
    job_title: Optional[str] = None
    organization: Optional[str] = None
    industry: Optional[str] = None
    country: Optional[str] = None
    employment_type: Optional[
        Literal[
            "full_time",
            "part_time",
            "internship",
            "contract",
            "self_employed",
            "volunteer",
        ]
    ] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    is_current: Optional[bool] = None
    responsibilities: Optional[str] = None

    @model_validator(mode="after")
    def validate_dates(self) -> "WorkEntry":
        if self.is_current is True and self.end_date is not None:
            raise ValueError("Current role must not have an end_date")
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValueError("end_date must be greater than or equal to start_date")
        return self


class ProfileSubmission(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    display_name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    citizenship_countries: Optional[list[str]] = None
    target_intake_year: Optional[int] = Field(default=None, ge=1900, le=2200)
    target_intake_term: Optional[str] = None
    # A complete form snapshot can contain blank fields and empty lists.
    # Require the lists so omission cannot silently delete existing entries.
    education: list[EducationEntry]
    work_experience: list[WorkEntry]


class ProgramSubmission(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    programme_name: str = Field(min_length=1)
    website: HttpUrl


class ProgramUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    apply_opt_in: bool
