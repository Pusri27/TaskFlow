#include "AiController.h"
#include <drogon/HttpClient.h>
#include <json/json.h>
#include <algorithm>
#include <cstdlib>
#include <memory>
#include <string>
#include <vector>

namespace {

// Strict $0 guard: ONLY OpenRouter's free router or explicit `:free` models are permitted.
bool isAllowedFreeModel(const std::string &model) {
    if (model == "openrouter/free") return true;
    const std::string suffix = ":free";
    return model.size() > suffix.size() &&
           model.compare(model.size() - suffix.size(), suffix.size(), suffix) == 0;
}

std::string trimCopy(const std::string &s) {
    size_t start = s.find_first_not_of(" \t\r\n\"'");
    if (start == std::string::npos) return "";
    size_t end = s.find_last_not_of(" \t\r\n\"'");
    return s.substr(start, end - start + 1);
}

std::vector<std::string> getFreeModelChain() {
    std::vector<std::string> chain;
    auto pushUniqueFree = [&chain](const std::string &candidate) {
        std::string cleaned = trimCopy(candidate);
        if (!isAllowedFreeModel(cleaned)) return;
        if (std::find(chain.begin(), chain.end(), cleaned) == chain.end()) {
            chain.push_back(cleaned);
        }
    };

    if (const char *envModel = std::getenv("OPENROUTER_MODEL")) {
        pushUniqueFree(envModel);
    }

    // Verified $0 free OpenRouter models (primary: official free router)
    pushUniqueFree("openrouter/free");
    pushUniqueFree("nvidia/nemotron-3.5-lightning:free");
    pushUniqueFree("nvidia/nemotron-3-ultra-550b-a55b:free");
    pushUniqueFree("google/gemma-4-26b-a4b-it:free");

    return chain;
}

std::string getOpenRouterApiKey() {
    const char *envKey = std::getenv("OPENROUTER_API_KEY");
    return envKey ? trimCopy(envKey) : "";
}

void addCorsHeaders(const drogon::HttpResponsePtr &resp) {
    resp->addHeader("Access-Control-Allow-Origin", "*");
    resp->addHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    resp->addHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
}

void sendFallbackResponse(
    const std::shared_ptr<std::function<void(const drogon::HttpResponsePtr &)>> &cb,
    const std::string &reason) {
    Json::Value res;
    res["source"] = "fallback";
    res["provider"] = "Built-in Heuristic";
    res["model"] = "local-fallback";
    res["content"] = "";
    res["notice"] = reason;

    auto resp = drogon::HttpResponse::newHttpJsonResponse(res);
    resp->setStatusCode(drogon::k200OK);
    addCorsHeaders(resp);
    (*cb)(resp);
}

void attemptOpenRouterModel(
    size_t idx,
    const std::string &apiKey,
    const std::string &prompt,
    const std::shared_ptr<std::vector<std::string>> &models,
    const std::shared_ptr<std::function<void(const drogon::HttpResponsePtr &)>> &cb) {
    if (idx >= models->size()) {
        sendFallbackResponse(cb, "Free upstream models temporarily busy; using local fallback.");
        return;
    }

    const std::string requestedModel = (*models)[idx];
    if (!isAllowedFreeModel(requestedModel)) {
        attemptOpenRouterModel(idx + 1, apiKey, prompt, models, cb);
        return;
    }

    Json::Value body;
    body["model"] = requestedModel;
    body["max_tokens"] = 900;
    body["temperature"] = 0.3;

    // Prevent reasoning-heavy free models from burning token budget/latency on hidden thoughts
    if (requestedModel.find("nemotron") != std::string::npos ||
        requestedModel == "openrouter/free") {
        Json::Value reasoning;
        reasoning["effort"] = "none";
        body["reasoning"] = reasoning;
    }

    Json::Value messages(Json::arrayValue);
    Json::Value sysMsg;
    sysMsg["role"] = "system";
    sysMsg["content"] =
        "You are a senior software engineer writing a concise Jira/Linear issue specification. "
        "Respond in plain English (no emojis, no markdown headings, no numbering before the paragraph). "
        "Write one short technical description paragraph (2-3 sentences), then a blank line, "
        "then the exact line 'Sub-Tasks:' followed by 4 concise numbered actionable engineering sub-tasks (1. to 4.).";
    messages.append(sysMsg);

    Json::Value userMsg;
    userMsg["role"] = "user";
    userMsg["content"] = "Task summary: " + prompt;
    messages.append(userMsg);

    body["messages"] = messages;

    Json::StreamWriterBuilder writer;
    writer["indentation"] = "";
    std::string bodyStr = Json::writeString(writer, body);

    auto client = drogon::HttpClient::newHttpClient("https://openrouter.ai");
    auto req = drogon::HttpRequest::newHttpRequest();
    req->setMethod(drogon::Post);
    req->setPath("/api/v1/chat/completions");
    req->setContentTypeCode(drogon::CT_APPLICATION_JSON);
    req->addHeader("Authorization", "Bearer " + apiKey);
    req->addHeader("HTTP-Referer", "https://taskflow.pusriananda.site");
    req->addHeader("X-Title", "TaskFlow C++17");
    req->setBody(bodyStr);

    client->sendRequest(
        req,
        [client, idx, apiKey, prompt, models, cb, requestedModel](
            drogon::ReqResult result, const drogon::HttpResponsePtr &upstreamResp) {
            if (result == drogon::ReqResult::Ok && upstreamResp &&
                upstreamResp->getStatusCode() == drogon::k200OK) {
                auto jsonPtr = upstreamResp->getJsonObject();
                if (jsonPtr && jsonPtr->isMember("choices") && (*jsonPtr)["choices"].isArray() &&
                    !(*jsonPtr)["choices"].empty()) {
                    const auto &msg = (*jsonPtr)["choices"][0]["message"];
                    std::string content = msg.isMember("content") && msg["content"].isString()
                                              ? trimCopy(msg["content"].asString())
                                              : "";
                    if (!content.empty()) {
                        std::string actualModel =
                            jsonPtr->isMember("model") && (*jsonPtr)["model"].isString()
                                ? (*jsonPtr)["model"].asString()
                                : requestedModel;

                        Json::Value out;
                        out["source"] = "openrouter";
                        out["provider"] = "OpenRouter (Free)";
                        out["model"] = actualModel;
                        out["content"] = content;

                        auto resp = drogon::HttpResponse::newHttpJsonResponse(out);
                        resp->setStatusCode(drogon::k200OK);
                        addCorsHeaders(resp);
                        (*cb)(resp);
                        return;
                    }
                }
            }

            // Try next $0 free model in chain
            attemptOpenRouterModel(idx + 1, apiKey, prompt, models, cb);
        },
        14.0);
}

}  // namespace

void AiController::getStatus(
    const drogon::HttpRequestPtr &req,
    std::function<void(const drogon::HttpResponsePtr &)> &&callback) {
    Json::Value res;
    res["configured"] = !getOpenRouterApiKey().empty();
    res["provider"] = "OpenRouter";
    res["free_only_enforced"] = true;

    Json::Value modelsArr(Json::arrayValue);
    for (const auto &m : getFreeModelChain()) {
        modelsArr.append(m);
    }
    res["models"] = modelsArr;

    auto resp = drogon::HttpResponse::newHttpJsonResponse(res);
    resp->setStatusCode(drogon::k200OK);
    addCorsHeaders(resp);
    callback(resp);
}

void AiController::generateBreakdown(
    const drogon::HttpRequestPtr &req,
    std::function<void(const drogon::HttpResponsePtr &)> &&callback) {
    auto cbShared =
        std::make_shared<std::function<void(const drogon::HttpResponsePtr &)>>(std::move(callback));

    auto jsonPtr = req->getJsonObject();
    if (!jsonPtr || !jsonPtr->isMember("prompt") || !(*jsonPtr)["prompt"].isString()) {
        Json::Value err;
        err["error"] = "Invalid payload. 'prompt' string is required.";
        auto resp = drogon::HttpResponse::newHttpJsonResponse(err);
        resp->setStatusCode(drogon::k400BadRequest);
        addCorsHeaders(resp);
        (*cbShared)(resp);
        return;
    }

    std::string prompt = trimCopy((*jsonPtr)["prompt"].asString());
    if (prompt.empty()) {
        Json::Value err;
        err["error"] = "Prompt cannot be empty.";
        auto resp = drogon::HttpResponse::newHttpJsonResponse(err);
        resp->setStatusCode(drogon::k400BadRequest);
        addCorsHeaders(resp);
        (*cbShared)(resp);
        return;
    }

    if (prompt.size() > 600) {
        prompt = prompt.substr(0, 600);
    }

    const std::string apiKey = getOpenRouterApiKey();
    if (apiKey.empty()) {
        sendFallbackResponse(cbShared, "OPENROUTER_API_KEY not configured on server.");
        return;
    }

    auto models = std::make_shared<std::vector<std::string>>(getFreeModelChain());
    attemptOpenRouterModel(0, apiKey, prompt, models, cbShared);
}
