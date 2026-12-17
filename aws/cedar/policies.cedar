// Amazon Verified Permissions / Cedar Authorization Policies
// for Blanket & Clothing Connect (Ahmedabad Winter Relief)

// 1. Public Visitors & All Authenticated Users can view verified places, needs, and public alerts
permit(
  principal,
  action in [Action::"ViewVerifiedPlaces", Action::"ViewNeeds", Action::"ViewAlerts"],
  resource
);

// 2. Donors, Volunteers, NGOs, and Admins can post new donations and Spot & Pin reports
permit(
  principal,
  action in [Action::"CreateDonation", Action::"CreateSpotReport"],
  resource
)
when {
  principal.role == "donor" ||
  principal.role == "volunteer" ||
  principal.role == "ngo" ||
  principal.role == "admin"
};

// 3. Only Volunteers can atomically claim and deliver relief bundles
permit(
  principal,
  action in [Action::"ClaimBundle", Action::"UpdateClaimStatus"],
  resource
)
when {
  principal.role == "volunteer"
};

// 4. Only Volunteers, NGOs, and Admins can view exact Spot & Pin coordinates and respond to reports
permit(
  principal,
  action in [Action::"ViewExactReportLocation", Action::"AcceptReport", Action::"ResolveReport"],
  resource
)
when {
  principal.role == "volunteer" ||
  principal.role == "ngo" ||
  principal.role == "admin"
};

// 5. Only NGOs (for their shelter) and Admins can manage needs and update shelter bed capacity
permit(
  principal,
  action in [Action::"UpsertNeed", Action::"UpdateBeds"],
  resource
)
when {
  principal.role == "ngo" ||
  principal.role == "admin"
};

// 6. Strictly Admins can verify or reject pending shelters and collection points
permit(
  principal,
  action == Action::"VerifyPlace",
  resource
)
when {
  principal.role == "admin"
};
