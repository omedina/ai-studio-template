<!-- memory {"id":"deployment-quota","title":"Decouple integration from production deployment","tags":["vercel","deployment","release","quota"],"evidence":["docs/EXPERIMENTS.md","docs/adr/0001-release-and-governance-foundation.md"],"related":[],"scope":"system","status":"verified","verified_at":"2026-12-07","review_after":"2027-01-07"} -->
# Decouple integration from production deployment

Historical experiments found canceled preview builds could still consume deployment quota. The release contract separates main and production. Consult the current hosting configuration and revalidate platform quotas before relying on historical limits.
