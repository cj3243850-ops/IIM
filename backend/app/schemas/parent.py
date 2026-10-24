from typing import List, Optional
from datetime import date
from pydantic import BaseModel

class WardBasicInfo(BaseModel):
    roll_number: str
    full_name: str
    department_code: Optional[str] = None
    batch: Optional[str] = None
    current_sem: Optional[int] = None
    section: Optional[str] = None
    email: Optional[str] = None
    mobile_number: Optional[str] = None

    class Config:
        from_attributes = True

class ParentWardsResponse(BaseModel):
    parent_identifier: str
    total_wards: int
    wards: List[WardBasicInfo]