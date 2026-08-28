// src/components/shared/PlaceholderPage.tsx

import React from "react";
import Alert from "react-bootstrap/Alert";
import Card from "react-bootstrap/Card";

interface PlaceholderPageProps {
  teamNumber: number;
  teamName: string;
  moduleName: string;
  children?: React.ReactNode;
}

const PlaceholderPage: React.FC<PlaceholderPageProps> = ({
  teamNumber,
  teamName,
  moduleName,
  children,
}) => (
  <div>
    <div className="d-flex align-items-center justify-content-between mb-4">
      <h1 className="h3 mb-0">{moduleName}</h1>
      <span className="badge bg-secondary">Team {teamNumber}</span>
    </div>

    {children ?? (
      <Card>
        <Card.Body className="text-center py-5">
          <Alert variant="warning" className="d-inline-flex align-items-center gap-2 mb-4">
            <i className="bi bi-cone-striped fs-4" aria-hidden="true" />
            <span>
              <strong>🚧 {teamName}</strong> module — page not yet built.
            </span>
          </Alert>
          <p className="text-muted mb-0">
            This placeholder lives at{" "}
            <code>src/modules/team{String(teamNumber).padStart(2, "0")}-*/pages/</code>.
            Replace this file's contents with your real implementation.
          </p>
        </Card.Body>
      </Card>
    )}
  </div>
);

export default PlaceholderPage;
