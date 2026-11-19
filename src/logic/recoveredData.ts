export const RECOVERED_USER_DATA = {
  version: 1,
  exportedAt: "2026-11-19T10:58:00.000Z",
  data: {
    accounts: [
      {
        id: "02182bba-8bce-4e78-903b-a2acdc6f7f44",
        name: "Cash",
        type: "cash",
        openingBalance: 550000,
        liquid: true,
        inHand: true,
        goalTarget: null,
        sortOrder: 0,
        createdAt: "2026-11-15T11:41:57.799Z",
        updatedAt: "2026-11-15T11:41:57.799Z",
        deletedAt: null
      },
      {
        id: "db44be1a-5325-4d79-a4f0-8cac7577ec82",
        name: "PNB",
        type: "bank",
        openingBalance: 100000,
        liquid: true,
        inHand: false,
        goalTarget: 2335000,
        sortOrder: 1,
        createdAt: "2026-11-14T18:21:16.983Z",
        updatedAt: "2026-11-18T17:53:01.357Z",
        deletedAt: null
      },
      {
        id: "c8df526e-67f6-4999-bd81-1f9180adafe5",
        name: "CRYPTO",
        type: "invested",
        openingBalance: 0,
        liquid: false,
        inHand: false,
        goalTarget: null,
        sortOrder: 2,
        createdAt: "2026-11-18T17:39:46.170Z",
        updatedAt: "2026-11-18T17:40:44.740Z",
        deletedAt: null
      },
      {
        id: "14eebfbf-2cee-4e33-9ddc-d1395bf60008",
        name: "JK",
        type: "bank",
        openingBalance: 600000,
        liquid: true,
        inHand: false,
        goalTarget: 7500000,
        sortOrder: 3,
        createdAt: "2026-11-14T18:21:55.301Z",
        updatedAt: "2026-11-15T11:40:09.727Z",
        deletedAt: "2026-11-15T11:40:09.727Z"
      },
      {
        id: "3ac928e1-a7f2-40bd-814c-efead5d0ad9e",
        name: "JBH",
        type: "wallet",
        openingBalance: 8900,
        liquid: true,
        inHand: false,
        goalTarget: null,
        sortOrder: 4,
        createdAt: "2026-11-15T10:20:38.477Z",
        updatedAt: "2026-11-15T11:39:13.373Z",
        deletedAt: "2026-11-15T11:39:13.373Z"
      },
      {
        id: "36c3e8f2-b7dd-4aa9-98d2-6428178102b5",
        name: "Shivi di",
        type: "payable",
        openingBalance: 2098500,
        liquid: false,
        inHand: false,
        goalTarget: null,
        sortOrder: 5,
        createdAt: "2026-11-18T17:45:38.138Z",
        updatedAt: "2026-11-18T17:45:38.138Z",
        deletedAt: null
      },
      {
        id: "8701ed78-06c7-4222-b964-86d19f4891d0",
        name: "MUKUL BHAIYA",
        type: "payable",
        openingBalance: 648500,
        liquid: false,
        inHand: false,
        goalTarget: null,
        sortOrder: 6,
        createdAt: "2026-11-14T18:22:28.424Z",
        updatedAt: "2026-11-14T18:22:28.424Z",
        deletedAt: null
      },
      {
        id: "bc0542e6-9f4b-4f6e-8023-b754cacd96c4",
        name: "Balkrishan",
        type: "receivable",
        openingBalance: 9310500,
        liquid: false,
        inHand: false,
        goalTarget: null,
        sortOrder: 7,
        createdAt: "2026-11-18T17:45:33.281Z",
        updatedAt: "2026-11-18T17:45:33.281Z",
        deletedAt: null
      },
      {
        id: "929bb25d-c407-48b2-92c3-c984cdc9dadf",
        name: "MOM",
        type: "receivable",
        openingBalance: 0,
        liquid: false,
        inHand: false,
        goalTarget: null,
        sortOrder: 8,
        createdAt: "2026-11-18T17:44:00.000Z",
        updatedAt: "2026-11-18T17:44:00.000Z",
        deletedAt: null
      }
    ],
    transactions: [
      {
        id: "747f2104-ddac-4249-b3d5-3adfbb024f13",
        type: "expense",
        amount: 550000,
        accountId: "02182bba-8bce-4e78-903b-a2acdc6f7f44",
        toAccountId: null,
        categoryId: null,
        note: "Depo to pnb",
        date: "2026-11-18",
        createdAt: "2026-11-18T17:41:19.378Z",
        updatedAt: "2026-11-18T17:41:19.378Z",
        deletedAt: null
      },
      {
        id: "136f069c-9371-4a9b-a76b-4f0f44d147a9",
        type: "expense",
        amount: 90000,
        accountId: "14eebfbf-2cee-4e33-9ddc-d1395bf60008",
        toAccountId: null,
        categoryId: null,
        note: "OUIH",
        date: "2026-11-15",
        createdAt: "2026-11-15T10:21:22.681Z",
        updatedAt: "2026-11-15T11:39:59.178Z",
        deletedAt: "2026-11-15T11:39:59.178Z"
      }
    ],
    personEntries: [
      {
        id: "64ab7d71-b470-4eb1-b011-0e7ea63483e8",
        personAccountId: "929bb25d-c407-48b2-92c3-c984cdc9dadf",
        direction: "out",
        amount: 1250000,
        note: "",
        date: "2026-11-18",
        dueDate: null,
        interestRate: null,
        interestType: null,
        createdAt: "2026-11-18T17:44:24.048Z",
        updatedAt: "2026-11-18T17:44:24.048Z",
        deletedAt: null
      }
    ],
    categories: [],
    dailyTasks: [
      {
        id: "27de4094-c75e-4e0f-9165-6adbe8ef1145",
        name: "Meditate",
        type: "amount",
        targetAmount: 10,
        unit: "Mins",
        weekdays: null,
        important: true,
        sortOrder: 1,
        createdAt: "2026-11-18T17:50:17.971Z",
        updatedAt: "2026-11-18T17:50:17.971Z",
        deletedAt: null
      },
      {
        id: "9477476c-6f36-42ff-b806-596a65fdf515",
        name: "Deep Work",
        type: "amount",
        targetAmount: 150,
        unit: "Mins",
        weekdays: null,
        important: false,
        sortOrder: 2,
        createdAt: "2026-11-18T17:49:25.132Z",
        updatedAt: "2026-11-18T17:49:29.058Z",
        deletedAt: null
      },
      {
        id: "63ec1bd9-b472-472f-9167-31c1ec33b446",
        name: "Read",
        type: "amount",
        targetAmount: 15,
        unit: "Mins",
        weekdays: null,
        important: true,
        sortOrder: 3,
        createdAt: "2026-11-18T17:48:55.785Z",
        updatedAt: "2026-11-18T17:48:55.785Z",
        deletedAt: null
      },
      {
        id: "5cd8de05-a84d-453e-832a-e80fed8f9ce2",
        name: "JHBJN",
        type: "boolean",
        targetAmount: null,
        unit: null,
        weekdays: null,
        important: false,
        sortOrder: 4,
        createdAt: "2026-11-15T10:19:42.395Z",
        updatedAt: "2026-11-15T14:04:17.050Z",
        deletedAt: "2026-11-15T14:04:17.050Z"
      },
      {
        id: "366afa34-5687-42e3-a626-1d0ccddae40d",
        name: "kjoihug",
        type: "boolean",
        targetAmount: null,
        unit: null,
        weekdays: null,
        important: false,
        sortOrder: 5,
        createdAt: "2026-11-15T05:06:50.754Z",
        updatedAt: "2026-11-15T05:07:58.255Z",
        deletedAt: "2026-11-15T05:07:58.255Z"
      }
    ],
    taskCompletions: [
      {
        id: "867f5298-6fa9-44f6-8057-562b2cd44378",
        taskId: "5cd8de05-a84d-453e-832a-e80fed8f9ce2",
        logicalDay: "2026-11-15",
        completed: true,
        value: 1,
        createdAt: "2026-11-15T10:20:02.203Z",
        updatedAt: "2026-11-15T10:20:02.203Z",
        deletedAt: null
      },
      {
        id: "abef1436-6dd5-45fd-9c62-bc57791a5c7c",
        taskId: "366afa34-5687-42e3-a626-1d0ccddae40d",
        logicalDay: "2026-11-15",
        value: 1,
        completed: true,
        createdAt: "2026-11-15T05:06:53.463Z",
        updatedAt: "2026-11-15T05:06:53.463Z",
        deletedAt: null
      },
      {
        id: "f1d1822c-cdae-4c0c-a23a-39b1d828571f",
        taskId: "63ec1bd9-b472-472f-9167-31c1ec33b446",
        logicalDay: "2026-11-18",
        value: 0,
        completed: false,
        createdAt: "2026-11-18T17:49:57.567Z",
        updatedAt: "2026-11-18T17:50:00.819Z",
        deletedAt: null
      }
    ],
    todos: [
      {
        id: "ad9a57ee-907b-4aa4-80cf-ec2bd76de1e3",
        title: "Eat Sushi",
        description: null,
        dueDate: null,
        dueTime: null,
        priority: "high" as const,
        reminder: null,
        completed: false,
        completedAt: null,
        createdAt: "2026-11-19T06:23:41.490Z",
        updatedAt: "2026-11-19T06:23:41.490Z",
        deletedAt: null
      },
      {
        id: "28184fd4-734f-48f5-822e-4d0744d4cf51",
        title: "OS Manual Work",
        description: "Print outs and index",
        dueDate: "2026-11-19",
        dueTime: null,
        priority: "medium" as const,
        reminder: null,
        completed: false,
        completedAt: null,
        createdAt: "2026-11-18T17:50:57.220Z",
        updatedAt: "2026-11-18T17:50:57.220Z",
        deletedAt: null
      },
      {
        id: "47b9aa71-9755-494a-90aa-43f60c92f4b0",
        title: "Watch Mozi",
        description: null,
        dueDate: null,
        dueTime: null,
        priority: "high" as const,
        reminder: null,
        completed: false,
        completedAt: null,
        createdAt: "2026-11-18T17:51:15.855Z",
        updatedAt: "2026-11-18T17:51:15.855Z",
        deletedAt: null
      },
      {
        id: "7ec8eab6-724f-48b8-9454-d0ac13c8562b",
        title: "mqwhvd",
        description: null,
        dueDate: "2026-11-15",
        dueTime: null,
        priority: "medium" as const,
        completed: true,
        completedAt: null,
        createdAt: "2026-11-15T05:06:43.343Z",
        updatedAt: "2026-11-15T05:07:42.222Z",
        deletedAt: "2026-11-15T05:07:42.222Z"
      },
      {
        id: "8f2b700c-5d06-4b7d-aeaf-e5f63f215a54",
        title: "BVGH",
        description: null,
        dueDate: "2026-11-15",
        dueTime: null,
        priority: "medium" as const,
        completed: false,
        completedAt: null,
        createdAt: "2026-11-15T10:20:20.162Z",
        updatedAt: "2026-11-15T14:04:14.341Z",
        deletedAt: "2026-11-15T14:04:14.341Z"
      }
    ],
    sleepSessions: [
      {
        id: "1f3ae615-3248-4e35-8334-7cb8f241cd41",
        bedtime: "2026-11-15T10:19:48.927Z",
        wakeTime: "2026-11-15T10:19:49.949Z",
        quality: 4,
        isNap: false,
        logicalDay: "2026-11-15",
        createdAt: "2026-11-15T10:19:48.927Z",
        updatedAt: "2026-11-15T15:33:35.810Z",
        deletedAt: "2026-11-15T15:33:35.810Z"
      },
      {
        id: "3f43d327-a867-48b3-b21f-be7e2d3f3b47",
        bedtime: "2026-11-15T05:06:28.394Z",
        wakeTime: "2026-11-15T05:06:36.854Z",
        quality: 4,
        isNap: false,
        logicalDay: "2026-11-15",
        createdAt: "2026-11-15T05:06:28.394Z",
        updatedAt: "2026-11-15T05:07:45.367Z",
        deletedAt: "2026-11-15T05:07:45.367Z"
      },
      {
        id: "cfbb08a6-cd0c-4bf0-ba18-813461d9e389",
        bedtime: "2026-11-15T15:33:54.509Z",
        wakeTime: "2026-11-15T15:33:00.000Z",
        quality: 4,
        notes: null,
        isNap: false,
        logicalDay: "2026-11-15",
        createdAt: "2026-11-15T15:33:54.509Z",
        updatedAt: "2026-11-18T18:29:43.245Z",
        deletedAt: "2026-11-18T18:29:43.245Z"
      }
    ],
    valuationSnapshots: [],
    netWorthSnapshots: []
  }
};
