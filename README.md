# Blanket & Clothing Connect

Winter relief coordination platform for Ahmedabad connecting donors, volunteers, verified night shelters, and NGOs — built with an AWS-ready serverless backend architecture.

## Quick Start (Runs Locally, No AWS Account Needed)

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

To run with **LocalStack + OpenSearch** locally:

```bash
docker compose -f aws/docker-compose.localstack.yml up -d
DYNAMODB_ENDPOINT=http://localhost:4566 npm run dev
```

## AWS Open-Source & Cloud Architecture

- **AWS SAM CLI (`aws/template.yaml`)**: Defines API Gateway HTTP API, Lambda handlers, DynamoDB tables with optimistic locking & TTL, EventBridge Scheduler, Cognito User Pool, S3 manifest bucket, and SNS alerts.
- **DynamoDB Conditional Writes (`backend/awsEngine.ts`)**: Atomic `claimBundle` and `acceptReport` flows enforce `#status = :available AND version = :v` so concurrent volunteer claims never double-book a bundle.
- **Cedar RBAC Policies (`aws/cedar/policies.cedar`)**: Enforces role-based authorization (`visitor`, `donor`, `volunteer`, `ngo`, `admin`) including exact coordinate privacy masking on Spot & Pin reports.
- **Strands Agents (`POST /api/agent/parse-donation`, `POST /api/reports/verify-ai`, `GET /api/agent/triage/:id`)**: Structures free-text donations, verifies citizen Spot & Pin coordinates/photos locally with zero AWS account needed, and computes shelter/bundle dispatch recommendations.
- **Amazon Bedrock (`amazon.nova-lite-v1:0`)**: Automatically upgrades `POST /api/reports/verify-ai` to multimodal Amazon Bedrock Nova Lite authenticity verification when AWS credentials are configured, flagging genuine pins as Help Needed Areas on `/map` and `/reports`.
- **SageMaker AI (`POST /api/sagemaker/cold-risk`)**: Computes hypothermia risk index and blanket staging estimates from temperature and fog conditions.
- **OpenSearch (`GET /api/opensearch/places`)**: Geo-distance and keyword search over verified relief hubs.

## Research Notes (Approximate Figures)

- India cold-wave fatalities (~700–1,000/year): Approximate historical range from NCRB accidental deaths reports; secondary cold-linked respiratory/cardiac deaths are tracked separately.
- Global cold-related mortality (~4.0–4.5M/year): Approximate global estimate from Lancet temperature-mortality studies.
- Coordinates, shelter capacities, and phone numbers in seed data are demo records for Ahmedabad pilot testing.

## 3-Minute Hackathon Demo Script

1. Open `/` and review Ahmedabad winter impact metrics and root-cause mapping.
2. Open `/map`, filter by **Urgent Needs Only** or **Beds Available Now**, and inspect `Smit Foundation` (`/places/p5`).
3. Switch to `DONOR: Riya Shah`, open `/donate`, test **Strands Smart Parser** (`"5 blankets and 3 kids jackets"`), and submit.
4. Switch to `VOLUNTEER: Karan Patel`, open `/bundles`, and click **Simulate Two Volunteers Claiming at Once** to observe one `SUCCEEDED` lock and one `ConditionalCheckFailedException`.
5. Open `/my-claims`, mark a bundle delivered, and watch shelter need progress update.
6. Switch to `NGO: Smit Foundation` (`/ngo`), mark a need fulfilled, and inspect the volunteer reassignment notification in the bell dropdown.
7. Switch to `ADMIN` (`/admin`), approve `New Riverfront Night Shelter (demo)`, and verify it appears on `/map`.
8. Open **Spot & Pin** (`/report`), tap a location, optionally upload a street photo, run **Verify Location & Photo with AWS AI** (Strands local agent / Amazon Bedrock Nova Lite) to mark an **AI-Verified Help Needed Area** on `/map`, then inspect exact coordinates and **Strands Triage** on `/reports`.
9. Open `/alerts`, toggle **Farmers Mode**, run the **SageMaker Cold-Risk Estimator**, and test the **SOS 108/112** dialog.
