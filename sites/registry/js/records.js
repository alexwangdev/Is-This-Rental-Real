// DEMO DATA. Every person, address, licence and account here is made up.
// Written by scripts/make-demo-records.mjs; do not edit by hand.
export const RECORDS = [
  {
    "property": {
      "address": "18 Harbour Lane, Unit 1203, Demo City",
      "ownerName": "Harriet Vale",
      "authorizedAgents": [],
      "signingKeys": []
    },
    "licence": {
      "required": false
    },
    "complaints": {
      "open": 0,
      "knownFraud": false
    },
    "neighbourhood": "Harbourfront",
    "medianRent": 2300
  },
  {
    "property": {
      "address": "42 Maple Court, Unit 5, Demo City",
      "ownerName": "Elena Novak",
      "authorizedAgents": [],
      "signingKeys": [
        "994a32c1ba66204347477b0266037d26a6c2e50a913ea6dabcd2a3da3dea3960"
      ]
    },
    "licence": {
      "required": true,
      "number": "DEMO-LIC-0042",
      "status": "valid"
    },
    "complaints": {
      "open": 0,
      "knownFraud": false
    },
    "neighbourhood": "Maple Heights",
    "medianRent": 2200
  },
  {
    "property": {
      "address": "7 Mill Road, Unit 2, Demo City",
      "ownerName": "Tomas Birk",
      "authorizedAgents": [
        "Lakeside Lettings"
      ],
      "signingKeys": []
    },
    "licence": {
      "required": true,
      "number": "DEMO-LIC-0107",
      "status": "expired"
    },
    "complaints": {
      "open": 0,
      "knownFraud": false
    },
    "neighbourhood": "Old Mill",
    "medianRent": 1850
  },
  {
    "property": {
      "address": "230 College Row, Unit 9, Demo City",
      "ownerName": "Amara Osei",
      "authorizedAgents": [],
      "signingKeys": []
    },
    "licence": {
      "required": false
    },
    "complaints": {
      "open": 2,
      "knownFraud": false
    },
    "neighbourhood": "College Row",
    "medianRent": 1650
  },
  {
    "property": {
      "address": "5 Harbour Lane, Unit 300, Demo City",
      "ownerName": "Joel Winter",
      "authorizedAgents": [],
      "signingKeys": []
    },
    "licence": {
      "required": false
    },
    "complaints": {
      "open": 4,
      "knownFraud": true
    },
    "neighbourhood": "Harbourfront",
    "medianRent": 2300
  }
];
