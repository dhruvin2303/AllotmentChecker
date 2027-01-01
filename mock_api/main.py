from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
import random

app = FastAPI(title="Allotment Checker Mock API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:8081",
        "http://127.0.0.1:8081",
    ],
    allow_methods=["GET"],
    allow_headers=["*"],
)

companies = [
    "Conceptia Technologies",
    "Shriram Food Industry",
    "Oswal Cables",
    "Transline Technologies",
    "ABC Industries",
    "Green Energy Solutions",
    "Sunrise Pharmaceuticals",
    "Future Tech Solutions",
    "Silverline Infrastructure",
    "Blue Ocean Logistics",
    "Royal Textile Industries",
    "Shree Diamond Exports",
    "Vertex Technologies",
    "Prime Healthcare",
    "Galaxy Solar Energy",
    "Apex Automobile",
    "Infinity Software",
    "National Engineering"
]

statuses = [
    "Allotted",
    "Not Allotted",
    "Not Applied",
    "Pending"
]

lot_sizes = [25, 50, 75, 100, 125, 150, 200]

allotments = {}

for i, company in enumerate(companies, start=1):

    ipo_id = f"IPO{i:03d}"

    status = random.choice(statuses)
    lot_size = random.choice(lot_sizes)

    if status == "Allotted":
        applied_shares = lot_size * random.randint(1, 5)
        allotted_shares = lot_size * random.randint(
            1, applied_shares // lot_size
        )

    elif status == "Not Allotted":
        applied_shares = lot_size * random.randint(1, 5)
        allotted_shares = 0

    elif status == "Not Applied":
        applied_shares = 0
        allotted_shares = 0

    else:
        applied_shares = lot_size * random.randint(1, 5)
        allotted_shares = None

    allotments[ipo_id] = {
        "ipo_id": ipo_id,
        "company": company,
        "status": status,
        "lot_size": lot_size,
        "applied_shares": applied_shares,
        "allotted_shares": allotted_shares,
    }


pan_allotments = {
    "ABCDE1234F": list(allotments.values()),
}


@app.get("/")
def home():
    return {
        "message": "Allotment Checker Mock API",
        "total_ipos": len(allotments)
    }


@app.get("/allotments")
def get_all_allotments():
    return allotments


@app.get("/allotment/pan/{pan}")
def check_allotment_by_pan(
    pan: str,
    company: str | None = Query(default=None),
):
    key = pan.strip().upper()
    records = pan_allotments.get(key)

    if not records:
        return {
            "pan": key,
            "found": False,
            "records": [],
            "message": "PAN not found"
        }

    if company and company.strip():
        target = company.strip().lower()

        match = next(
            (
                r for r in records
                if target in r["company"].lower()
                or r["company"].lower() in target
            ),
            None,
        )

        if not match:
            return {
                "pan": key,
                "found": False,
                "match": None,
                "message": "No mock allotment record for this IPO",
            }

        return {
            "pan": key,
            "found": True,
            "match": match
        }

    return {
        "pan": key,
        "found": True,
        "records": records
    }


@app.get("/allotment/{ipo_id}")
def check_allotment(ipo_id: str):
    return allotments.get(
        ipo_id.upper(),
        {"message": "IPO not found"},
    )


@app.get("/summary")
def get_summary():
    return {
        "total_ipos": len(allotments),
        "allotted": sum(
            1 for r in allotments.values()
            if r["status"] == "Allotted"
        ),
        "not_allotted": sum(
            1 for r in allotments.values()
            if r["status"] == "Not Allotted"
        ),
        "not_applied": sum(
            1 for r in allotments.values()
            if r["status"] == "Not Applied"
        ),
        "pending": sum(
            1 for r in allotments.values()
            if r["status"] == "Pending"
        )
    }
