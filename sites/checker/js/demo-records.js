// DEMO DATA. Every person, address, licence and account here is made up.
// Written by scripts/make-demo-records.mjs; do not edit by hand.
export const DEMO_RECORDS = {
  "registry": [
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
      "medianRent": 2300
    },
    {
      "property": {
        "address": "42 Maple Court, Unit 5, Demo City",
        "ownerName": "Elena Novak",
        "authorizedAgents": [],
        "signingKeys": [
          "5e25d01f98a1e3437465c0f91ba87a5e5a5e69fd922343a3a7c512b9640460ec"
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
      "medianRent": 2200
    }
  ],
  "declarations": [
    {
      "address": "42 Maple Court, Unit 5, Demo City",
      "current": {
        "payload": {
          "landlordName": "Elena Novak",
          "role": "owner",
          "address": "42 Maple Court, Unit 5, Demo City",
          "licenceNumber": "DEMO-LIC-0042",
          "account": {
            "holderName": "Elena Novak",
            "fingerprint": "2bf21afaa03e9da0dd3a2143b604058ff25f1ceac56857227fa757676597e995"
          },
          "lease": {
            "termMonths": 12,
            "rentMonthly": 2150,
            "deposit": 2150,
            "currency": "CAD",
            "utilities": "Heat and water included; tenant pays electricity",
            "termination": "60 days written notice"
          }
        },
        "publicKey": {
          "kty": "EC",
          "crv": "P-256",
          "x": "_KLnY0WefmWRGWWC9SCPA4VTppEtImSHMsJxcw0gmjE",
          "y": "IOS7f7zKOIoYlbbyQqHJNbqR1Ud8zY8khPl8BWQRDTM"
        },
        "signature": "i82UxLl13aZZtYLY5E9dNF5wr2r5dXfdIqmFQNvq8uoIG4U5PQzSsK+VYLCIbTnPeVnR1ueNuwkXV+C6RX54dg=="
      },
      "afterSwap": {
        "payload": {
          "landlordName": "Elena Novak",
          "role": "owner",
          "address": "42 Maple Court, Unit 5, Demo City",
          "licenceNumber": "DEMO-LIC-0042",
          "account": {
            "holderName": "Elena Novak",
            "fingerprint": "76ec5529b4328be13a807079af47070c8c1c0fc251736387c9e1b9f8b52d0305"
          },
          "lease": {
            "termMonths": 12,
            "rentMonthly": 2150,
            "deposit": 2150,
            "currency": "CAD",
            "utilities": "Heat and water included; tenant pays electricity",
            "termination": "60 days written notice"
          }
        },
        "publicKey": {
          "kty": "EC",
          "crv": "P-256",
          "x": "_KLnY0WefmWRGWWC9SCPA4VTppEtImSHMsJxcw0gmjE",
          "y": "IOS7f7zKOIoYlbbyQqHJNbqR1Ud8zY8khPl8BWQRDTM"
        },
        "signature": "H+yxWuSVxqf8SFxVoSxJ7aa0hgW0/cDfyrmN++tYhXpIfNOGAgWuOu+GkQSO1uNyq2UGJPUoeooBlCgxbjeQHQ=="
      }
    }
  ]
};
