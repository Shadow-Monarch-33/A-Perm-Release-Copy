// Precomputed deterministic recognition diagram corner sticker data for all 42 CMLL cases + aliases
export interface CMLLCornerStickers {
  U: string;
  F?: string;
  R?: string;
  B?: string;
  L?: string;
}

export interface CMLLCaseDiagramData {
  UFL: CMLLCornerStickers;
  UFR: CMLLCornerStickers;
  UBR: CMLLCornerStickers;
  UBL: CMLLCornerStickers;
}

export const CMLL_DIAGRAM_DATA: Record<string, CMLLCaseDiagramData> = {
  "cmll-o1": {
    "UFL": {
      "U": "U",
      "F": "L",
      "L": "B"
    },
    "UFR": {
      "U": "U",
      "R": "R",
      "F": "F"
    },
    "UBR": {
      "U": "U",
      "B": "F",
      "R": "L"
    },
    "UBL": {
      "U": "U",
      "L": "B",
      "B": "R"
    }
  },
  "cmll-o2": {
    "UFL": {
      "U": "U",
      "F": "F",
      "L": "L"
    },
    "UFR": {
      "U": "U",
      "R": "L",
      "F": "B"
    },
    "UBR": {
      "U": "U",
      "B": "B",
      "R": "R"
    },
    "UBL": {
      "U": "U",
      "L": "R",
      "B": "F"
    }
  },
  "cmll-h1": {
    "UFL": {
      "U": "L",
      "F": "U",
      "L": "F"
    },
    "UFR": {
      "U": "R",
      "R": "F",
      "F": "U"
    },
    "UBR": {
      "U": "R",
      "B": "U",
      "R": "B"
    },
    "UBL": {
      "U": "L",
      "L": "B",
      "B": "U"
    }
  },
  "cmll-h2": {
    "UFL": {
      "U": "F",
      "F": "U",
      "L": "R"
    },
    "UFR": {
      "U": "F",
      "R": "L",
      "F": "U"
    },
    "UBR": {
      "U": "B",
      "B": "U",
      "R": "L"
    },
    "UBL": {
      "U": "B",
      "L": "R",
      "B": "U"
    }
  },
  "cmll-h3": {
    "UFL": {
      "U": "R",
      "F": "F",
      "L": "U"
    },
    "UFR": {
      "U": "R",
      "R": "U",
      "F": "B"
    },
    "UBR": {
      "U": "F",
      "B": "L",
      "R": "U"
    },
    "UBL": {
      "U": "B",
      "L": "U",
      "B": "L"
    }
  },
  "cmll-h4": {
    "UFL": {
      "U": "F",
      "F": "L",
      "L": "U"
    },
    "UFR": {
      "U": "R",
      "R": "U",
      "F": "B"
    },
    "UBR": {
      "U": "R",
      "B": "F",
      "R": "U"
    },
    "UBL": {
      "U": "B",
      "L": "U",
      "B": "L"
    }
  },
  "cmll-pi1": {
    "UFL": {
      "U": "F",
      "F": "L",
      "L": "U"
    },
    "UFR": {
      "U": "R",
      "R": "F",
      "F": "U"
    },
    "UBR": {
      "U": "R",
      "B": "U",
      "R": "B"
    },
    "UBL": {
      "U": "B",
      "L": "U",
      "B": "L"
    }
  },
  "cmll-pi2": {
    "UFL": {
      "U": "L",
      "F": "B",
      "L": "U"
    },
    "UFR": {
      "U": "F",
      "R": "U",
      "F": "R"
    },
    "UBR": {
      "U": "L",
      "B": "U",
      "R": "F"
    },
    "UBL": {
      "U": "B",
      "L": "R",
      "B": "U"
    }
  },
  "cmll-pi3": {
    "UFL": {
      "U": "L",
      "F": "B",
      "L": "U"
    },
    "UFR": {
      "U": "R",
      "R": "U",
      "F": "B"
    },
    "UBR": {
      "U": "L",
      "B": "U",
      "R": "F"
    },
    "UBL": {
      "U": "R",
      "L": "F",
      "B": "U"
    }
  },
  "cmll-pi4": {
    "UFL": {
      "U": "R",
      "F": "U",
      "L": "B"
    },
    "UFR": {
      "U": "R",
      "R": "F",
      "F": "U"
    },
    "UBR": {
      "U": "L",
      "B": "B",
      "R": "U"
    },
    "UBL": {
      "U": "L",
      "L": "U",
      "B": "F"
    }
  },
  "cmll-pi5": {
    "UFL": {
      "U": "B",
      "F": "R",
      "L": "U"
    },
    "UFR": {
      "U": "R",
      "R": "F",
      "F": "U"
    },
    "UBR": {
      "U": "B",
      "B": "U",
      "R": "L"
    },
    "UBL": {
      "U": "L",
      "L": "U",
      "B": "F"
    }
  },
  "cmll-pi6": {
    "UFL": {
      "U": "B",
      "F": "U",
      "L": "L"
    },
    "UFR": {
      "U": "B",
      "R": "R",
      "F": "U"
    },
    "UBR": {
      "U": "R",
      "B": "F",
      "R": "U"
    },
    "UBL": {
      "U": "L",
      "L": "U",
      "B": "F"
    }
  },
  "cmll-u1": {
    "UFL": {
      "U": "R",
      "F": "U",
      "L": "B"
    },
    "UFR": {
      "U": "F",
      "R": "L",
      "F": "U"
    },
    "UBR": {
      "U": "U",
      "B": "R",
      "R": "F"
    },
    "UBL": {
      "U": "U",
      "L": "L",
      "B": "B"
    }
  },
  "cmll-u2": {
    "UFL": {
      "U": "U",
      "F": "F",
      "L": "L"
    },
    "UFR": {
      "U": "U",
      "R": "R",
      "F": "F"
    },
    "UBR": {
      "U": "R",
      "B": "U",
      "R": "B"
    },
    "UBL": {
      "U": "L",
      "L": "B",
      "B": "U"
    }
  },
  "cmll-u3": {
    "UFL": {
      "U": "U",
      "F": "B",
      "L": "R"
    },
    "UFR": {
      "U": "U",
      "R": "R",
      "F": "F"
    },
    "UBR": {
      "U": "L",
      "B": "U",
      "R": "F"
    },
    "UBL": {
      "U": "L",
      "L": "B",
      "B": "U"
    }
  },
  "cmll-u4": {
    "UFL": {
      "U": "U",
      "F": "F",
      "L": "L"
    },
    "UFR": {
      "U": "U",
      "R": "B",
      "F": "R"
    },
    "UBR": {
      "U": "B",
      "B": "U",
      "R": "L"
    },
    "UBL": {
      "U": "R",
      "L": "F",
      "B": "U"
    }
  },
  "cmll-u5": {
    "UFL": {
      "U": "R",
      "F": "U",
      "L": "B"
    },
    "UFR": {
      "U": "L",
      "R": "B",
      "F": "U"
    },
    "UBR": {
      "U": "U",
      "B": "R",
      "R": "F"
    },
    "UBL": {
      "U": "U",
      "L": "F",
      "B": "L"
    }
  },
  "cmll-u6": {
    "UFL": {
      "U": "U",
      "F": "F",
      "L": "L"
    },
    "UFR": {
      "U": "U",
      "R": "R",
      "F": "F"
    },
    "UBR": {
      "U": "B",
      "B": "U",
      "R": "L"
    },
    "UBL": {
      "U": "B",
      "L": "R",
      "B": "U"
    }
  },
  "cmll-t1": {
    "UFL": {
      "U": "R",
      "F": "U",
      "L": "B"
    },
    "UFR": {
      "U": "U",
      "R": "R",
      "F": "F"
    },
    "UBR": {
      "U": "U",
      "B": "L",
      "R": "B"
    },
    "UBL": {
      "U": "F",
      "L": "L",
      "B": "U"
    }
  },
  "cmll-t2": {
    "UFL": {
      "U": "U",
      "F": "F",
      "L": "L"
    },
    "UFR": {
      "U": "L",
      "R": "B",
      "F": "U"
    },
    "UBR": {
      "U": "F",
      "B": "U",
      "R": "R"
    },
    "UBL": {
      "U": "U",
      "L": "B",
      "B": "R"
    }
  },
  "cmll-t3": {
    "UFL": {
      "U": "U",
      "F": "R",
      "L": "F"
    },
    "UFR": {
      "U": "U",
      "R": "B",
      "F": "R"
    },
    "UBR": {
      "U": "L",
      "B": "B",
      "R": "U"
    },
    "UBL": {
      "U": "L",
      "L": "U",
      "B": "F"
    }
  },
  "cmll-t4": {
    "UFL": {
      "U": "U",
      "F": "B",
      "L": "R"
    },
    "UFR": {
      "U": "U",
      "R": "L",
      "F": "B"
    },
    "UBR": {
      "U": "R",
      "B": "F",
      "R": "U"
    },
    "UBL": {
      "U": "L",
      "L": "U",
      "B": "F"
    }
  },
  "cmll-t5": {
    "UFL": {
      "U": "U",
      "F": "L",
      "L": "B"
    },
    "UFR": {
      "U": "U",
      "R": "B",
      "F": "R"
    },
    "UBR": {
      "U": "F",
      "B": "L",
      "R": "U"
    },
    "UBL": {
      "U": "F",
      "L": "U",
      "B": "R"
    }
  },
  "cmll-t6": {
    "UFL": {
      "U": "U",
      "F": "R",
      "L": "F"
    },
    "UFR": {
      "U": "U",
      "R": "F",
      "F": "L"
    },
    "UBR": {
      "U": "L",
      "B": "B",
      "R": "U"
    },
    "UBL": {
      "U": "R",
      "L": "U",
      "B": "B"
    }
  },
  "cmll-l1": {
    "UFL": {
      "U": "B",
      "F": "U",
      "L": "L"
    },
    "UFR": {
      "U": "U",
      "R": "B",
      "F": "R"
    },
    "UBR": {
      "U": "F",
      "B": "L",
      "R": "U"
    },
    "UBL": {
      "U": "U",
      "L": "R",
      "B": "F"
    }
  },
  "cmll-l2": {
    "UFL": {
      "U": "B",
      "F": "U",
      "L": "L"
    },
    "UFR": {
      "U": "U",
      "R": "R",
      "F": "F"
    },
    "UBR": {
      "U": "F",
      "B": "L",
      "R": "U"
    },
    "UBL": {
      "U": "U",
      "L": "B",
      "B": "R"
    }
  },
  "cmll-l3": {
    "UFL": {
      "U": "U",
      "F": "F",
      "L": "L"
    },
    "UFR": {
      "U": "B",
      "R": "U",
      "F": "L"
    },
    "UBR": {
      "U": "U",
      "B": "R",
      "R": "F"
    },
    "UBL": {
      "U": "B",
      "L": "R",
      "B": "U"
    }
  },
  "cmll-l4": {
    "UFL": {
      "U": "F",
      "F": "U",
      "L": "R"
    },
    "UFR": {
      "U": "U",
      "R": "B",
      "F": "R"
    },
    "UBR": {
      "U": "F",
      "B": "L",
      "R": "U"
    },
    "UBL": {
      "U": "U",
      "L": "L",
      "B": "B"
    }
  },
  "cmll-l5": {
    "UFL": {
      "U": "B",
      "F": "U",
      "L": "L"
    },
    "UFR": {
      "U": "U",
      "R": "B",
      "F": "R"
    },
    "UBR": {
      "U": "R",
      "B": "F",
      "R": "U"
    },
    "UBL": {
      "U": "U",
      "L": "F",
      "B": "L"
    }
  },
  "cmll-l6": {
    "UFL": {
      "U": "B",
      "F": "R",
      "L": "U"
    },
    "UFR": {
      "U": "U",
      "R": "L",
      "F": "B"
    },
    "UBR": {
      "U": "L",
      "B": "U",
      "R": "F"
    },
    "UBL": {
      "U": "U",
      "L": "R",
      "B": "F"
    }
  },
  "cmll-s1": {
    "UFL": {
      "U": "U",
      "F": "B",
      "L": "R"
    },
    "UFR": {
      "U": "L",
      "R": "B",
      "F": "U"
    },
    "UBR": {
      "U": "F",
      "B": "L",
      "R": "U"
    },
    "UBL": {
      "U": "R",
      "L": "F",
      "B": "U"
    }
  },
  "cmll-s2": {
    "UFL": {
      "U": "R",
      "F": "F",
      "L": "U"
    },
    "UFR": {
      "U": "F",
      "R": "L",
      "F": "U"
    },
    "UBR": {
      "U": "U",
      "B": "L",
      "R": "B"
    },
    "UBL": {
      "U": "B",
      "L": "R",
      "B": "U"
    }
  },
  "cmll-s3": {
    "UFL": {
      "U": "U",
      "F": "F",
      "L": "L"
    },
    "UFR": {
      "U": "L",
      "R": "B",
      "F": "U"
    },
    "UBR": {
      "U": "R",
      "B": "F",
      "R": "U"
    },
    "UBL": {
      "U": "B",
      "L": "R",
      "B": "U"
    }
  },
  "cmll-s4": {
    "UFL": {
      "U": "U",
      "F": "R",
      "L": "F"
    },
    "UFR": {
      "U": "L",
      "R": "B",
      "F": "U"
    },
    "UBR": {
      "U": "B",
      "B": "R",
      "R": "U"
    },
    "UBL": {
      "U": "F",
      "L": "L",
      "B": "U"
    }
  },
  "cmll-s5": {
    "UFL": {
      "U": "U",
      "F": "R",
      "L": "F"
    },
    "UFR": {
      "U": "L",
      "R": "B",
      "F": "U"
    },
    "UBR": {
      "U": "F",
      "B": "L",
      "R": "U"
    },
    "UBL": {
      "U": "B",
      "L": "R",
      "B": "U"
    }
  },
  "cmll-s6": {
    "UFL": {
      "U": "U",
      "F": "R",
      "L": "F"
    },
    "UFR": {
      "U": "B",
      "R": "R",
      "F": "U"
    },
    "UBR": {
      "U": "F",
      "B": "L",
      "R": "U"
    },
    "UBL": {
      "U": "L",
      "L": "B",
      "B": "U"
    }
  },
  "cmll-as1": {
    "UFL": {
      "U": "R",
      "F": "U",
      "L": "B"
    },
    "UFR": {
      "U": "B",
      "R": "U",
      "F": "L"
    },
    "UBR": {
      "U": "L",
      "B": "U",
      "R": "F"
    },
    "UBL": {
      "U": "U",
      "L": "R",
      "B": "F"
    }
  },
  "cmll-as2": {
    "UFL": {
      "U": "F",
      "F": "U",
      "L": "R"
    },
    "UFR": {
      "U": "U",
      "R": "F",
      "F": "L"
    },
    "UBR": {
      "U": "B",
      "B": "U",
      "R": "L"
    },
    "UBL": {
      "U": "R",
      "L": "U",
      "B": "B"
    }
  },
  "cmll-as3": {
    "UFL": {
      "U": "F",
      "F": "U",
      "L": "R"
    },
    "UFR": {
      "U": "R",
      "R": "U",
      "F": "B"
    },
    "UBR": {
      "U": "L",
      "B": "U",
      "R": "F"
    },
    "UBL": {
      "U": "U",
      "L": "L",
      "B": "B"
    }
  },
  "cmll-as4": {
    "UFL": {
      "U": "B",
      "F": "U",
      "L": "L"
    },
    "UFR": {
      "U": "U",
      "R": "F",
      "F": "L"
    },
    "UBR": {
      "U": "R",
      "B": "U",
      "R": "B"
    },
    "UBL": {
      "U": "F",
      "L": "U",
      "B": "R"
    }
  },
  "cmll-as5": {
    "UFL": {
      "U": "R",
      "F": "U",
      "L": "B"
    },
    "UFR": {
      "U": "U",
      "R": "F",
      "F": "L"
    },
    "UBR": {
      "U": "F",
      "B": "U",
      "R": "R"
    },
    "UBL": {
      "U": "B",
      "L": "U",
      "B": "L"
    }
  },
  "cmll-as6": {
    "UFL": {
      "U": "R",
      "F": "U",
      "L": "B"
    },
    "UFR": {
      "U": "U",
      "R": "F",
      "F": "L"
    },
    "UBR": {
      "U": "B",
      "B": "U",
      "R": "L"
    },
    "UBL": {
      "U": "F",
      "L": "U",
      "B": "R"
    }
  },
  "cmll-h5": {
    "UFL": {
      "U": "U",
      "F": "L",
      "L": "B"
    },
    "UFR": {
      "U": "U",
      "R": "R",
      "F": "F"
    },
    "UBR": {
      "U": "U",
      "B": "F",
      "R": "L"
    },
    "UBL": {
      "U": "U",
      "L": "B",
      "B": "R"
    }
  },
  "cmll-h6": {
    "UFL": {
      "U": "U",
      "F": "F",
      "L": "L"
    },
    "UFR": {
      "U": "U",
      "R": "L",
      "F": "B"
    },
    "UBR": {
      "U": "U",
      "B": "B",
      "R": "R"
    },
    "UBL": {
      "U": "U",
      "L": "R",
      "B": "F"
    }
  }
};
