import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { useMcqApi } from "@/mcq/lib/api";
import { permitted } from "@/academy/lib/academy";
import { CheckInCard, type TodayAttendance } from "@/components/attendance/CheckInCard";
import { MyAttendanceHistory } from "@/components/attendance/MyAttendanceHistory";

// The person's own attendance on their dashboard, whatever else their role shows: check in and out
// (the personal dashboard already has that card; the admin's gets it here) and their history.
export function PersonalAttendance({ checkIn = false, history = true }: { checkIn?: boolean; history?: boolean }) {
  const { user } = useAuth();
  const api = useMcqApi();
  const on = permitted(user, "attendance");
  const { data } = useQuery({
    // The same request and key as the personal dashboard, so check-in refreshes both.
    queryKey: ["/api/dashboard/personal", "daily"],
    queryFn: () => api.get<TodayAttendance>("/api/dashboard/personal?period=daily"),
    enabled: on && checkIn,
  });
  if (!on) return null;
  return (
    <>
      {checkIn && <CheckInCard today={data} />}
      {history && <MyAttendanceHistory />}
    </>
  );
}
