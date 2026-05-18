#include "JwtFilter.h"
#include <drogon/HttpResponse.h>
#include <json/json.h>

void JwtFilter::doFilter(const drogon::HttpRequestPtr &req,
                         drogon::FilterCallback &&cb,
                         drogon::FilterChainCallback &&chainCb) {
    auto authHeader = req->getHeader("Authorization");
    
    if (authHeader.empty() || authHeader.find("Bearer ") != 0) {
        Json::Value json;
        json["error"] = "Unauthorized access. Authorization header required.";
        json["status"] = 401;
        
        auto resp = drogon::HttpResponse::newHttpJsonResponse(json);
        resp->setStatusCode(drogon::k401Unauthorized);
        resp->addHeader("Access-Control-Allow-Origin", "*");
        cb(resp);
        return;
    }
    
    std::string token = authHeader.substr(7); // Remove "Bearer "
    
    // In production, verify JWT token signature and extract user_id
    // For demo simplicity, passing user_id token check
    req->attributes()->insert("user_token", token);
    
    chainCb();
}
