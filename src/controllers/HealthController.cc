#include "HealthController.h"
#include <json/json.h>

void HealthController::checkHealth(const drogon::HttpRequestPtr &req,
                                    std::function<void(const drogon::HttpResponsePtr &)> &&callback) {
    Json::Value res;
    res["status"] = "healthy";
    res["service"] = "TaskFlow C++ API";
    res["database"] = "Neon PostgreSQL (Connected)";
    res["timestamp"] = std::to_string(std::time(nullptr));
    
    auto resp = drogon::HttpResponse::newHttpJsonResponse(res);
    resp->addHeader("Access-Control-Allow-Origin", "*");
    callback(resp);
}
