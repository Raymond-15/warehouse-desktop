import { useEffect, useState } from "react";
import Sidebar from "./components/Sidebar";
import UpdateBanner from "./components/UpdateBanner";
import Dashboard from "./pages/Dashboard";
import ItemsPage from "./pages/ItemsPage";
import StockMovementPage from "./pages/StockMovementPage";
import HistoryPage from "./pages/HistoryPage";
import SettingsPage from "./pages/SettingsPage";
import MasterDataPage from "./pages/MasterDataPage";

export default function App() {
  const [activePage, setActivePage] = useState("dashboard");
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [appVersion, setAppVersion] = useState("1.0.0");
  const [updateState, setUpdateState] = useState(null);

  useEffect(() => {
    if (window.warehouseAPI?.getAppInfo) {
      window.warehouseAPI.getAppInfo().then((res) => {
        if (res.success && res.data?.version) {
          setAppVersion(res.data.version);
        }
      });
    }

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    let unsubscribeUpdate = null;
    if (window.warehouseAPI?.onUpdateStatus) {
      unsubscribeUpdate = window.warehouseAPI.onUpdateStatus((payload) => {
        setUpdateState(payload);
      });
    }

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      if (unsubscribeUpdate) unsubscribeUpdate();
    };
  }, []);

  const renderPage = () => {
    switch (activePage) {
      case "dashboard":
        return <Dashboard onNavigate={setActivePage} />;
      case "stock-in":
        return <StockMovementPage key="IN" tipe="IN" />;
      case "stock-out":
        return <StockMovementPage key="OUT" tipe="OUT" />;
      case "items":
        return <ItemsPage />;
      case "master-data":
        return <MasterDataPage />;
      case "history":
        return <HistoryPage />;
      case "settings":
        return <SettingsPage isOnline={isOnline} updateState={updateState} />;
      default:
        return <Dashboard onNavigate={setActivePage} />;
    }
  };

  return (
    <div className="app-shell">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        isOnline={isOnline}
        appVersion={appVersion}
      />

      <div className="main-area">
        <UpdateBanner updateState={updateState} />
        <main className="content-scroll">{renderPage()}</main>
      </div>
    </div>
  );
}
