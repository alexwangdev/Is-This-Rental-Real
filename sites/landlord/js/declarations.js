// DEMO DATA. Every person, address, licence and account here is made up.
// Written by scripts/make-demo-records.mjs; do not edit by hand.
export const DECLARATIONS = [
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
        "x": "CpDEJdKlQ0p8nc9tdr4P5kv3ftHbaQRN-ZVCPp1c7Us",
        "y": "B9xIgWXamtGxbuYuRWzdU8jDrYNMqtY5A0qFhze2qRs"
      },
      "signature": "IasYoIZZ4u4lSJGcUW+P9imqGRZEvOZKHJKgBRnV7fMlvE+aGF/1f9NdDKIq0T/Q3JsKzXDfoiSea6GSBYblQw=="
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
        "x": "CpDEJdKlQ0p8nc9tdr4P5kv3ftHbaQRN-ZVCPp1c7Us",
        "y": "B9xIgWXamtGxbuYuRWzdU8jDrYNMqtY5A0qFhze2qRs"
      },
      "signature": "7z6tiu9Ftj38+Cw/JVsdKj6syd1QxF6BS2fVmQcVaBG1dUrCYbm9Q0gY752WpjkSAsEbMAus1x6hFQyY/lN3Jw=="
    }
  }
];
