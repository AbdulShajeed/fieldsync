import { useQuery } from "@tanstack/react-query";
import { FlatList, RefreshControl, Text, View } from "react-native";
import { Card, EmptyState, StatusBadge } from "@/components/ui";
import { api } from "@/lib/api";
import type { Job } from "@/lib/types";
import { spacing, useAppTheme } from "@/theme";

export default function JobsScreen() {
  const { colors } = useAppTheme();
  const { data, isFetching, refetch } = useQuery({
    queryKey: ["jobs"],
    queryFn: () => api<{ jobs: Job[] }>("/jobs").then((r) => r.jobs),
  });

  return (
    <FlatList
      data={data ?? []}
      keyExtractor={(job) => job.id}
      contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}
      refreshControl={<RefreshControl refreshing={isFetching} onRefresh={() => void refetch()} />}
      ListEmptyComponent={<EmptyState icon="briefcase-outline" title="No jobs yet" />}
      renderItem={({ item }) => (
        <Card>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={{ color: colors.text, fontSize: 16, fontWeight: "600" }}>{item.title}</Text>
            <StatusBadge status={item.status} />
          </View>
          <Text style={{ color: colors.muted }}>{item.address}</Text>
        </Card>
      )}
    />
  );
}
