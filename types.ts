import type { Color, Point, Shape, Configuration } from "./types-2";

type ComplexType = {
  items: [
    {
      attr1: number;
      attr2: {
        nested: string | number;
      };
    },
  ];
  other: "12" | Record<string, null>;
};

type Status = "active" | "inactive" | "pending";

type User = {
  id: number;
  username: string;
  email?: string;
  status: Status;
  tags: string[];
  metadata: Record<string, unknown>;
};

type ApiResponse<T> = {
  data: T;
  error?: string;
  timestamp: number;
};

type UserResponse = ApiResponse<User>;

type DeepNested = {
  level1: {
    level2: {
      level3: {
        value: string;
        options: ("option1" | "option2" | "option3")[];
      };
    };
  };
};

type MixedArray = (string | number | boolean)[];

type TupleWithOptional = [string, number, boolean?];

type GodType = {
  shapes: Shape[];
  backgroundColor: Color;
  defaultPosition: Point;
  config: Configuration;
  complexType: ComplexType;
  userResponse?: UserResponse;
  deepNested: DeepNested;
  mixedArray: MixedArray;
  tupleWithOptional: TupleWithOptional;
};
