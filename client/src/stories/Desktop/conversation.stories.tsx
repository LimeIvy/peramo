import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Conversation from "@/features/conversation/Conversation";
import Settings from "@/features/settings/Settings";

const queryClient = new QueryClient();

const meta = {
  title: "Desktop/Conversation",
  component: Conversation,
  parameters: { layout: "fullscreen" },
  decorators: [(Story) => (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/conversation"]}>
        <Routes>
          <Route path="/conversation" element={<Story />} />
          <Route path="/settings/*" element={<Settings />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  )],
} satisfies Meta<typeof Conversation>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
